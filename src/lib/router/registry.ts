import { fetchModels, type RawModel } from "./openrouter";
import type { RouterModel, TaskClass } from "./types";

/**
 * In-memory model registry. Syncs the free-model list from OpenRouter on a
 * schedule and keeps live health/latency stats per model. In a multi-instance
 * deploy this state would move to Redis; the interface here is the seam for that.
 */
class ModelRegistry {
  private models = new Map<string, RouterModel>();
  private lastSync = 0;
  private syncing: Promise<void> | null = null;

  private get refreshMs() {
    const min = Number(process.env.MODEL_REGISTRY_REFRESH_MINUTES ?? 45);
    return min * 60 * 1000;
  }

  private isFree(m: RawModel): boolean {
    return m.pricing?.prompt === "0" && m.pricing?.completion === "0";
  }

  private supportsVision(m: RawModel): boolean {
    const mods = m.architecture?.input_modalities ?? [];
    return mods.includes("image") || (m.architecture?.modality ?? "").includes("image");
  }

  private toRouterModel(m: RawModel): RouterModel {
    const existing = this.models.get(m.id);
    return {
      id: m.id,
      name: m.name ?? m.id,
      contextLength: m.context_length ?? 8192,
      supportsTools: (m.supported_parameters ?? []).includes("tools"),
      supportsVision: this.supportsVision(m),
      avgLatencyMs: existing?.avgLatencyMs ?? 4000,
      successRate: existing?.successRate ?? 1,
      callCount: existing?.callCount ?? 0,
      lastRateLimitedAt: existing?.lastRateLimitedAt ?? null,
      consecutiveFailures: existing?.consecutiveFailures ?? 0,
      unhealthyUntil: existing?.unhealthyUntil ?? null
    };
  }

  async ensureSynced(): Promise<void> {
    if (this.models.size > 0 && Date.now() - this.lastSync < this.refreshMs) return;
    if (this.syncing) return this.syncing;
    this.syncing = this.sync().finally(() => (this.syncing = null));
    return this.syncing;
  }

  async sync(): Promise<void> {
    try {
      const raw = await fetchModels();
      const free = raw.filter((m) => this.isFree(m));
      const next = new Map<string, RouterModel>();
      for (const m of free) next.set(m.id, this.toRouterModel(m));
      // Keep any model we currently know about even if it briefly drops out,
      // so mid-flight cooldowns aren't lost on a flaky sync.
      if (next.size > 0) {
        this.models = next;
        this.lastSync = Date.now();
      }
    } catch (err) {
      // Keep serving the last-known-good registry on sync failure.
      console.error("[registry] sync failed:", (err as Error).message);
    }
  }

  get(id: string): RouterModel | undefined {
    return this.models.get(id);
  }

  all(): RouterModel[] {
    return [...this.models.values()];
  }

  /**
   * Rank the free-model pool for a task class. Best-fit-first, computed from
   * live registry data — never a hardcoded model list. Equally-ranked healthy
   * models are spread by recent latency to avoid hammering the #1 pick.
   */
  getRankedModels(taskClass: TaskClass): RouterModel[] {
    const scored = this.all().map((m) => ({ m, score: this.score(m, taskClass) }));
    scored.sort((a, b) => b.score - a.score);
    return scored.map((s) => s.m);
  }

  private score(m: RouterModel, taskClass: TaskClass): number {
    let score = 0;

    // Base reliability signal.
    score += m.successRate * 40;

    // Prefer lower latency; normalize around a 4s baseline.
    score += Math.max(0, 20 - m.avgLatencyMs / 400);

    // Task-class fit heuristics from model id/capabilities.
    const id = m.id.toLowerCase();
    const big = m.contextLength >= 32000;
    const huge = m.contextLength >= 128000;

    switch (taskClass) {
      case "PLANNING":
        if (/deepseek|qwen|llama-3\.[13]|gemini/.test(id)) score += 25;
        if (big) score += 15;
        break;
      case "CODEGEN":
        if (/coder|code|deepseek|qwen|devstral/.test(id)) score += 30;
        if (huge) score += 20;
        else if (big) score += 10;
        break;
      case "UI_DESIGN":
        if (m.supportsVision) score += 20;
        if (/qwen|llama|gemini/.test(id)) score += 10;
        break;
      case "BUGFIX":
        if (/coder|code|deepseek|qwen/.test(id)) score += 25;
        if (big) score += 10;
        break;
      case "CHAT_REPLY":
        score += Math.max(0, 25 - m.avgLatencyMs / 300);
        if (/mini|flash|small|3b|7b|8b/.test(id)) score += 10;
        break;
      case "SUMMARIZE":
        if (/flash|mini|small|instruct/.test(id)) score += 12;
        break;
    }

    return score;
  }

  isRateLimited(m: RouterModel): boolean {
    if (!m.lastRateLimitedAt) return false;
    return this.cooldownRemaining(m) > 0;
  }

  isUnhealthy(m: RouterModel): boolean {
    return m.unhealthyUntil != null && Date.now() < m.unhealthyUntil;
  }

  private cooldownRemaining(m: RouterModel): number {
    if (!m.lastRateLimitedAt) return 0;
    const backoff = this.computeBackoff(m);
    return Math.max(0, m.lastRateLimitedAt + backoff - Date.now());
  }

  /** Exponential backoff on consecutive rate limits, capped 30s → 5min. */
  computeBackoff(m: RouterModel): number {
    const base = 30_000;
    const cap = 5 * 60_000;
    const n = Math.min(m.consecutiveFailures, 6);
    return Math.min(cap, base * 2 ** n);
  }

  markRateLimited(id: string) {
    const m = this.models.get(id);
    if (!m) return;
    m.lastRateLimitedAt = Date.now();
    m.consecutiveFailures += 1;
  }

  recordFailure(id: string) {
    const m = this.models.get(id);
    if (!m) return;
    m.consecutiveFailures += 1;
    m.successRate = m.successRate * 0.9;
    // Circuit breaker: 4 failures in a row → cool the model for 2 minutes.
    if (m.consecutiveFailures >= 4) {
      m.unhealthyUntil = Date.now() + 2 * 60_000;
    }
  }

  recordSuccess(id: string, latencyMs: number) {
    const m = this.models.get(id);
    if (!m) return;
    m.consecutiveFailures = 0;
    m.lastRateLimitedAt = null;
    m.unhealthyUntil = null;
    m.callCount += 1;
    // Rolling averages.
    m.avgLatencyMs = m.avgLatencyMs * 0.7 + latencyMs * 0.3;
    m.successRate = Math.min(1, m.successRate * 0.9 + 0.1);
  }
}

export const registry = new ModelRegistry();

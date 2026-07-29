import crypto from "node:crypto";
import type { GenerateTask, GenerateOptions } from "./types";

/**
 * Exact-hash response cache. Boilerplate scaffolding prompts repeat often; a
 * hash hit skips the model call entirely. Semantic/embedding caching is a
 * documented later extension — exact hashing covers most scaffolding reuse.
 */
class ResponseCache {
  private store = new Map<string, { value: string; expires: number }>();
  private ttlMs = 60 * 60 * 1000;
  private maxEntries = 500;

  key(task: GenerateTask, opts: GenerateOptions): string {
    const payload = JSON.stringify({
      c: task.class,
      s: task.system ?? "",
      m: task.messages,
      t: opts.temperature ?? 0.4,
      j: opts.json ?? false
    });
    return crypto.createHash("sha256").update(payload).digest("hex");
  }

  get(key: string): string | null {
    const hit = this.store.get(key);
    if (!hit) return null;
    if (Date.now() > hit.expires) {
      this.store.delete(key);
      return null;
    }
    return hit.value;
  }

  set(key: string, value: string) {
    if (this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest) this.store.delete(oldest);
    }
    this.store.set(key, { value, expires: Date.now() + this.ttlMs });
  }
}

export const responseCache = new ResponseCache();

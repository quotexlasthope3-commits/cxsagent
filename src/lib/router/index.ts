import { prisma } from "@/lib/db";
import { registry } from "./registry";
import { responseCache } from "./cache";
import {
  streamCompletion,
  OpenRouterRateLimit,
  OpenRouterServerError
} from "./openrouter";
import {
  NoAvailableModelError,
  type GenerateMeta,
  type GenerateOptions,
  type GenerateTask,
  type ChatMessage
} from "./types";

export { NoAvailableModelError };
export type { GenerateTask, GenerateOptions, GenerateMeta, ChatMessage };
export { registry };

const MAX_CANDIDATES = 6;

/** Simple in-process concurrency cap per model (Redis/BullMQ is the scale-out seam). */
const inFlight = new Map<string, number>();
const MAX_CONCURRENT_PER_MODEL = 3;

function acquire(modelId: string): boolean {
  const n = inFlight.get(modelId) ?? 0;
  if (n >= MAX_CONCURRENT_PER_MODEL) return false;
  inFlight.set(modelId, n + 1);
  return true;
}
function release(modelId: string) {
  inFlight.set(modelId, Math.max(0, (inFlight.get(modelId) ?? 1) - 1));
}

async function logCall(
  modelId: string,
  taskClass: string,
  success: boolean,
  latencyMs: number,
  fallbackDepth: number
) {
  try {
    await prisma.modelStat.create({
      data: { modelId, taskClass, success, latencyMs: Math.round(latencyMs), fallbackDepth }
    });
  } catch {
    // Observability must never take down a generation call.
  }
}

/**
 * The single entry point for all AI calls in XCA AGENT.
 *
 * Picks the best free model for the task class, streams tokens, and fails over
 * silently to the next candidate on rate-limit/server errors — including
 * mid-stream, where it restarts on the next model and re-streams. Callers
 * receive one continuous token stream and never know which model served it.
 */
export async function* generate(
  task: GenerateTask,
  opts: GenerateOptions = {}
): AsyncGenerator<string, GenerateMeta> {
  await registry.ensureSynced();

  const cacheKey = responseCache.key(task, opts);
  if (!opts.noCache) {
    const cached = responseCache.get(cacheKey);
    if (cached !== null) {
      yield cached;
      return { modelId: "cache", fallbackDepth: 0, cached: true };
    }
  }

  const messages: ChatMessage[] = task.system
    ? [{ role: "system", content: task.system }, ...task.messages]
    : task.messages;

  const candidates = registry
    .getRankedModels(task.class)
    .filter((m) => !registry.isRateLimited(m) && !registry.isUnhealthy(m))
    .slice(0, MAX_CANDIDATES);

  let fallbackDepth = 0;

  for (const model of candidates) {
    if (!acquire(model.id)) {
      fallbackDepth++;
      continue;
    }

    const started = Date.now();
    let emitted = "";

    try {
      const stream = streamCompletion(model.id, messages, {
        temperature: opts.temperature,
        maxTokens: opts.maxTokens,
        json: opts.json
      });

      for await (const delta of stream) {
        emitted += delta;
        yield delta;
      }

      const latency = Date.now() - started;
      registry.recordSuccess(model.id, latency);
      void logCall(model.id, task.class, true, latency, fallbackDepth);
      if (!opts.noCache && emitted.length > 0) responseCache.set(cacheKey, emitted);
      return { modelId: model.id, fallbackDepth, cached: false };
    } catch (err) {
      const latency = Date.now() - started;
      if (err instanceof OpenRouterRateLimit) {
        registry.markRateLimited(model.id);
      } else if (err instanceof OpenRouterServerError) {
        registry.recordFailure(model.id);
      } else {
        registry.recordFailure(model.id);
      }
      void logCall(model.id, task.class, false, latency, fallbackDepth);
      fallbackDepth++;

      if (emitted.length > 0) {
        // Mid-stream failure: the caller already received partial tokens.
        // Emit a separator so downstream consumers can detect the restart,
        // then continue on the next candidate which re-streams from scratch.
        yield "\n";
      }
      continue;
    } finally {
      release(model.id);
    }
  }

  throw new NoAvailableModelError(task.class);
}

/** Convenience: run generate() to completion and return the full text. */
export async function generateText(
  task: GenerateTask,
  opts: GenerateOptions = {}
): Promise<{ text: string; meta: GenerateMeta }> {
  let text = "";
  const gen = generate(task, opts);
  while (true) {
    const { value, done } = await gen.next();
    if (done) return { text, meta: value };
    text += value;
  }
}

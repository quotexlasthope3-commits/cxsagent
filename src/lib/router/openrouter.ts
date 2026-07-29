import type { ChatMessage } from "./types";

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

function headers() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");
  return {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    "X-Title": process.env.OPENROUTER_APP_NAME ?? "XCA AGENT"
  };
}

export interface RawModel {
  id: string;
  name?: string;
  context_length?: number;
  architecture?: { modality?: string; input_modalities?: string[] };
  pricing?: { prompt?: string; completion?: string };
  supported_parameters?: string[];
}

/** Fetch the full model catalog from OpenRouter. */
export async function fetchModels(): Promise<RawModel[]> {
  const res = await fetch(`${OPENROUTER_BASE}/models`, { headers: headers() });
  if (!res.ok) throw new Error(`OpenRouter /models failed: ${res.status}`);
  const json = (await res.json()) as { data: RawModel[] };
  return json.data ?? [];
}

export class OpenRouterRateLimit extends Error {}
export class OpenRouterServerError extends Error {}

/**
 * Open a streaming chat completion. Yields token deltas as strings.
 * Throws OpenRouterRateLimit on 429 and OpenRouterServerError on 5xx so the
 * router can classify the failure and fail over.
 */
export async function* streamCompletion(
  modelId: string,
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number; json?: boolean; signal?: AbortSignal }
): AsyncGenerator<string> {
  const res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: "POST",
    headers: headers(),
    signal: opts.signal,
    body: JSON.stringify({
      model: modelId,
      messages,
      stream: true,
      temperature: opts.temperature ?? 0.4,
      max_tokens: opts.maxTokens,
      ...(opts.json ? { response_format: { type: "json_object" } } : {})
    })
  });

  if (res.status === 429) throw new OpenRouterRateLimit(modelId);
  if (res.status >= 500) throw new OpenRouterServerError(`${modelId}: ${res.status}`);
  if (!res.ok || !res.body) throw new Error(`OpenRouter error ${res.status} for ${modelId}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const parsed = JSON.parse(data);
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) yield delta as string;
      } catch {
        // partial JSON across chunk boundary; keep buffering
      }
    }
  }
}

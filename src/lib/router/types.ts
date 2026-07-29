export type TaskClass =
  | "PLANNING"
  | "CODEGEN"
  | "UI_DESIGN"
  | "BUGFIX"
  | "CHAT_REPLY"
  | "SUMMARIZE";

export interface RouterModel {
  id: string;
  name: string;
  contextLength: number;
  supportsTools: boolean;
  supportsVision: boolean;
  avgLatencyMs: number;
  successRate: number;
  callCount: number;
  lastRateLimitedAt: number | null;
  consecutiveFailures: number;
  unhealthyUntil: number | null;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GenerateTask {
  class: TaskClass;
  system?: string;
  messages: ChatMessage[];
}

export interface GenerateOptions {
  temperature?: number;
  maxTokens?: number;
  /** Force JSON-object style output where the model supports it. */
  json?: boolean;
  /** Skip the response cache for this call. */
  noCache?: boolean;
}

export interface GenerateMeta {
  modelId: string;
  fallbackDepth: number;
  cached: boolean;
}

export class NoAvailableModelError extends Error {
  constructor(taskClass: TaskClass) {
    super(`No available model for task class ${taskClass}`);
    this.name = "NoAvailableModelError";
  }
}

export class RateLimitError extends Error {
  constructor(modelId: string) {
    super(`Rate limited: ${modelId}`);
    this.name = "RateLimitError";
  }
}

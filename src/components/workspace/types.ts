export interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

export interface ReasoningStep {
  text: string;
}

export type WorkspaceTab = "preview" | "code" | "terminal";

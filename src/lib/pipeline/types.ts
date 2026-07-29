export interface DataModelField {
  name: string;
  type: string;
  required?: boolean;
}

export interface DataModel {
  name: string;
  fields: DataModelField[];
}

export interface PageSpec {
  route: string;
  name: string;
  description: string;
}

export interface ProjectSpec {
  summary: string;
  pages: PageSpec[];
  dataModels: DataModel[];
  authRequired: boolean;
  integrations: string[];
}

export type FileTree = Record<string, string>;

export interface ProjectState {
  projectId: string;
  spec: ProjectSpec | null;
  fileTree: FileTree;
  chatHistory: { role: "user" | "assistant"; content: string }[];
  lastBuildLogs: string | null;
  lastError: string | null;
  checkpointId: string | null;
}

/** Events streamed to the chat pane over SSE during a pipeline run. */
export type PipelineEvent =
  | { type: "stage"; stage: string; label: string }
  | { type: "reasoning"; text: string }
  | { type: "file"; path: string; action: "create" | "update" }
  | { type: "file_content"; path: string; content: string }
  | { type: "chat"; delta: string }
  | { type: "spec"; spec: ProjectSpec }
  | { type: "error"; message: string }
  | { type: "clarify"; question: string }
  | { type: "done"; checkpointId: string | null };

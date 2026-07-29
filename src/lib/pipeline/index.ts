import { NoAvailableModelError } from "@/lib/router";
import { runPlanner } from "./planner";
import { runScaffolder } from "./scaffolder";
import { codeFile, implementationOrder } from "./coder";
import { runFixer } from "./fixer";
import { runExplainer } from "./explainer";
import {
  loadState,
  persistState,
  appendMessage,
  saveCheckpoint
} from "./persist";
import type { PipelineEvent, ProjectState } from "./types";

export { loadState, rollbackTo } from "./persist";
export type { ProjectState, PipelineEvent } from "./types";

/**
 * The full Agent Pipeline: Planner → Scaffolder → Coder → Fixer → Explainer.
 *
 * Threads one ProjectState through every stage, persisting after each so a
 * crash is resumable. Yields PipelineEvents for the SSE route to stream into
 * the chat pane. Never talks to OpenRouter directly — only through the router.
 */
export async function* runPipeline(
  projectId: string,
  userMessage: string
): AsyncGenerator<PipelineEvent> {
  let state: ProjectState;
  try {
    state = await loadState(projectId);
  } catch (err) {
    yield { type: "error", message: (err as Error).message };
    return;
  }

  await appendMessage(projectId, "user", userMessage);
  state.chatHistory.push({ role: "user", content: userMessage });

  try {
    // ---- Stage 1: Planner ----
    yield { type: "stage", stage: "planner", label: "Planning" };
    const plan = await runPlanner(state, userMessage);

    if (plan.clarify) {
      yield { type: "clarify", question: plan.clarify };
      await appendMessage(projectId, "assistant", plan.clarify);
      yield { type: "done", checkpointId: null };
      return;
    }

    state.spec = plan.spec;
    await persistState(state);
    yield { type: "spec", spec: plan.spec };
    yield {
      type: "reasoning",
      text: `Planned: ${plan.spec.pages.length} pages, ${plan.spec.dataModels.length} data models, ${plan.spec.authRequired ? "auth" : "no auth"}${plan.spec.integrations.length ? ", " + plan.spec.integrations.join("/") : ""}`
    };

    // ---- Stage 2: Scaffolder ----
    yield { type: "stage", stage: "scaffolder", label: "Scaffolding" };
    state.fileTree = runScaffolder(plan.spec, state.fileTree);
    await persistState(state);
    for (const path of Object.keys(state.fileTree)) {
      yield { type: "file", path, action: "create" };
    }

    // ---- Stage 3: Coder ----
    yield { type: "stage", stage: "coder", label: "Writing code" };
    const order = implementationOrder(plan.spec, state.fileTree);
    const touched: string[] = [];
    for (const path of order) {
      yield { type: "reasoning", text: `Writing ${path}` };
      let content = "";
      const gen = codeFile(path, plan.spec, state.fileTree);
      while (true) {
        const { value, done } = await gen.next();
        if (done) {
          content = value;
          break;
        }
        yield { type: "chat", delta: value };
      }
      state.fileTree[path] = content;
      touched.push(path);
      yield { type: "file", path, action: "update" };
      yield { type: "file_content", path, content };
      await persistState(state);
    }

    // ---- Stage 4: Fixer ----
    yield { type: "stage", stage: "fixer", label: "Building & fixing" };
    const fix = await runFixer(state.fileTree, (msg) =>
      pushReasoning(msg)
    );
    // Drain buffered fixer messages as reasoning events.
    for (const msg of drainReasoning()) yield { type: "reasoning", text: msg };

    state.fileTree = fix.files;
    state.lastBuildLogs = fix.logs;
    state.lastError = fix.error;
    await persistState(state);

    let checkpointId: string | null = null;
    if (fix.ok) {
      checkpointId = await saveCheckpoint(state, autoLabel(userMessage));
      state.checkpointId = checkpointId;
    }

    // ---- Stage 5: Explainer ----
    yield { type: "stage", stage: "explainer", label: "Summarizing" };
    let summary = "";
    const exp = runExplainer(state, touched, fix.ok);
    while (true) {
      const { value, done } = await exp.next();
      if (done) {
        summary = value;
        break;
      }
      yield { type: "chat", delta: value };
    }
    await appendMessage(projectId, "assistant", summary);

    yield { type: "done", checkpointId };
  } catch (err) {
    if (err instanceof NoAvailableModelError) {
      yield {
        type: "error",
        message: "High demand right now — all free models are busy. I'll retry in the background shortly."
      };
    } else {
      yield { type: "error", message: (err as Error).message };
    }
  }
}

// Small buffer so the synchronous fixer callback can hand messages to the generator.
let reasoningBuffer: string[] = [];
function pushReasoning(msg: string) {
  reasoningBuffer.push(msg);
}
function drainReasoning(): string[] {
  const out = reasoningBuffer;
  reasoningBuffer = [];
  return out;
}

function autoLabel(userMessage: string): string {
  const clean = userMessage.trim().replace(/\s+/g, " ");
  return clean.length > 48 ? clean.slice(0, 45) + "…" : clean || "Checkpoint";
}

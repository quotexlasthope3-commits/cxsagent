import { generate } from "@/lib/router";
import { extractCode } from "./json";
import { createSandbox, type BuildResult } from "@/lib/sandbox";
import type { FileTree } from "./types";

const SYSTEM = `You are the Fixer stage of XCA AGENT. You are given ONE file and a build error. Rewrite the file to fix the error.
Output ONLY the corrected file contents — no prose, no markdown fences, no explanation. Write complete, working code.`;

export const MAX_FIX_ATTEMPTS = 4;

export interface FixerOutcome {
  ok: boolean;
  files: FileTree;
  logs: string;
  error: string | null;
  attempts: number;
}

/**
 * Stage 4 — Reviewer/Fixer. Builds in the sandbox, and on failure feeds only
 * the failing file + error message (not the whole project) to the router for a
 * targeted patch, then rebuilds. Repeats up to MAX_FIX_ATTEMPTS. On unresolved
 * failure it stops and surfaces the raw error for the Explainer to translate.
 *
 * onEvent lets the caller stream per-attempt progress to the chat pane.
 */
export async function runFixer(
  files: FileTree,
  onEvent?: (msg: string) => void
): Promise<FixerOutcome> {
  const sandbox = createSandbox();
  let current = { ...files };
  let attempts = 0;
  let result: BuildResult;

  await sandbox.writeFiles(current);
  result = await sandbox.build();

  while (!result.ok && attempts < MAX_FIX_ATTEMPTS) {
    attempts++;
    const failing = result.error?.file;
    const message = result.error?.message ?? result.logs;
    onEvent?.(`Fix attempt ${attempts}/${MAX_FIX_ATTEMPTS}: ${message}`);

    if (!failing || !(failing in current)) break;

    const patched = await patchFile(failing, current[failing], message);
    current = { ...current, [failing]: patched };

    await sandbox.writeFiles(current);
    result = await sandbox.build();
  }

  return {
    ok: result.ok,
    files: current,
    logs: result.logs,
    error: result.ok ? null : result.error?.message ?? result.logs,
    attempts
  };
}

async function patchFile(path: string, content: string, error: string): Promise<string> {
  const context = `File: ${path}
Build error: ${error}

Current contents:
${content}`;
  let raw = "";
  const gen = generate(
    { class: "BUGFIX", system: SYSTEM, messages: [{ role: "user", content: context }] },
    { temperature: 0.1, maxTokens: 4000 }
  );
  while (true) {
    const { value, done } = await gen.next();
    if (done) break;
    raw += value;
  }
  return extractCode(raw) || content;
}

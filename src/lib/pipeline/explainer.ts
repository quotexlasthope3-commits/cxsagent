import { generate } from "@/lib/router";
import type { ProjectState } from "./types";

const SYSTEM = `You are the Explainer stage of XCA AGENT. In 2-4 short sentences, tell the user in plain language what was just built or changed and suggest one next step.
Rules:
- No code dumps, no stack traces, no markdown headings.
- Be concrete ("Added a login page and a projects dashboard") not vague ("Made improvements").
- End with one suggested next step as a question.`;

/**
 * Stage 5 — Explainer. Streams a concise, plain-language summary to the chat
 * pane. This is the only stage output the average user reads closely. If the
 * Fixer ended in unresolved failure, it explains what's broken and the options.
 */
export async function* runExplainer(
  state: ProjectState,
  filesTouched: string[],
  buildOk: boolean
): AsyncGenerator<string, string> {
  const context = buildOk
    ? `The build succeeded. Files created/changed: ${filesTouched.join(", ")}.
Project summary: ${state.spec?.summary ?? ""}.
Pages: ${state.spec?.pages.map((p) => p.name).join(", ") ?? ""}.`
    : `The build did NOT succeed after automatic fix attempts.
Last error:\n${state.lastError ?? "unknown"}\n
Explain in plain language what's broken and that the user can either keep debugging or roll back to the last checkpoint.`;

  let text = "";
  const gen = generate(
    { class: "SUMMARIZE", system: SYSTEM, messages: [{ role: "user", content: context }] },
    { temperature: 0.5, maxTokens: 400 }
  );
  while (true) {
    const { value, done } = await gen.next();
    if (done) break;
    text += value;
    yield value;
  }
  return text;
}

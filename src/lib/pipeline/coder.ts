import { generate } from "@/lib/router";
import { extractCode } from "./json";
import type { ProjectSpec, FileTree, PageSpec } from "./types";

const SYSTEM = `You are the Coder stage of XCA AGENT. You write a single file of a Next.js 14 App Router + TypeScript + Tailwind project.
Rules:
- Output ONLY the file contents. No prose, no explanation, no markdown fences.
- Use "use client" only when the component needs interactivity.
- Keep imports valid and self-contained. Assume Tailwind is configured.
- Do not invent external packages beyond next/react/tailwind unless the spec names an integration.
- Write complete, working code — no TODOs, no "...", no placeholders.`;

/** Which files the Coder should implement, in dependency order. */
export function implementationOrder(spec: ProjectSpec, files: FileTree): string[] {
  const order: string[] = [];
  const push = (p: string) => {
    if (p in files && !order.includes(p)) order.push(p);
  };

  // 1. data models → 2. shared components → 3. pages
  Object.keys(files)
    .filter((p) => p.startsWith("src/models/"))
    .forEach(push);
  Object.keys(files)
    .filter((p) => p.startsWith("src/components/"))
    .forEach(push);

  const home = "src/app/page.tsx";
  for (const page of spec.pages) {
    const route = page.route.trim().replace(/\/$/, "") || "/";
    push(route === "/" ? home : `src/app${route}/page.tsx`);
  }
  push(home);
  return order;
}

function fileBrief(path: string, spec: ProjectSpec): string {
  const page = spec.pages.find((p: PageSpec) => {
    const route = p.route.trim().replace(/\/$/, "") || "/";
    const target = route === "/" ? "src/app/page.tsx" : `src/app${route}/page.tsx`;
    return target === path;
  });
  if (page) return `This is the page "${page.name}" at route ${page.route}. ${page.description}`;
  if (path.startsWith("src/models/")) return `This is a TypeScript data-model type definition.`;
  return `Implement this file to fit the project.`;
}

/**
 * Stage 3 — Coder. Streams implementation for one file at a time in dependency
 * order. Yields token deltas so the chat/code panes update live; returns the
 * final file content. The caller writes each completed file into the tree and
 * triggers an incremental preview reload.
 */
export async function* codeFile(
  path: string,
  spec: ProjectSpec,
  files: FileTree
): AsyncGenerator<string, string> {
  const existing = files[path];
  const context = `Project summary: ${spec.summary}
Auth required: ${spec.authRequired}
Integrations: ${spec.integrations.join(", ") || "none"}
Data models: ${spec.dataModels.map((m) => m.name).join(", ") || "none"}
Pages: ${spec.pages.map((p) => `${p.route} (${p.name})`).join(", ")}

File to write: ${path}
${fileBrief(path, spec)}
${existing ? `\nCurrent contents (rewrite fully):\n${existing}` : ""}`;

  let raw = "";
  const gen = generate(
    {
      class: "CODEGEN",
      system: SYSTEM,
      messages: [{ role: "user", content: context }]
    },
    { temperature: 0.2, maxTokens: 4000 }
  );

  while (true) {
    const { value, done } = await gen.next();
    if (done) break;
    raw += value;
    yield value;
  }

  return extractCode(raw) || existing || "";
}

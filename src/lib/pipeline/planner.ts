import { z } from "zod";
import { generateText } from "@/lib/router";
import { extractJson } from "./json";
import type { ProjectSpec, ProjectState } from "./types";

const specSchema = z.object({
  summary: z.string(),
  pages: z.array(
    z.object({ route: z.string(), name: z.string(), description: z.string() })
  ),
  dataModels: z.array(
    z.object({
      name: z.string(),
      fields: z.array(
        z.object({
          name: z.string(),
          type: z.string(),
          required: z.boolean().optional()
        })
      )
    })
  ),
  authRequired: z.boolean(),
  integrations: z.array(z.string())
});

const SYSTEM = `You are the Planner stage of XCA AGENT, a tool that builds Next.js 14 (App Router) + TypeScript + Tailwind apps.
Turn the user's request into a structured project spec. For edits to an existing spec, return the FULL updated spec (not a diff) but change only what the request implies.
Respond with ONLY a JSON object, no prose, matching exactly:
{
  "summary": string,
  "pages": [{ "route": string, "name": string, "description": string }],
  "dataModels": [{ "name": string, "fields": [{ "name": string, "type": string, "required": boolean }] }],
  "authRequired": boolean,
  "integrations": string[]
}`;

export interface PlanResult {
  spec: ProjectSpec;
  clarify?: string;
}

/**
 * Stage 1 — Planner. Produces a validated ProjectSpec. Retries once with a
 * corrective prompt on invalid JSON before failing. If the request is too
 * ambiguous to spec, returns a single clarifying question instead of guessing.
 */
export async function runPlanner(
  state: ProjectState,
  userMessage: string
): Promise<PlanResult> {
  const context = state.spec
    ? `Current spec:\n${JSON.stringify(state.spec, null, 2)}\n\nUser's edit request: ${userMessage}`
    : `New project request: ${userMessage}`;

  const attempt = async (corrective?: string): Promise<ProjectSpec | null> => {
    const { text } = await generateText(
      {
        class: "PLANNING",
        system: SYSTEM,
        messages: [{ role: "user", content: corrective ? `${context}\n\n${corrective}` : context }]
      },
      { json: true, temperature: 0.3 }
    );
    const raw = extractJson(text);
    if (!raw) return null;
    try {
      const parsed = specSchema.parse(JSON.parse(raw));
      return parsed as ProjectSpec;
    } catch {
      return null;
    }
  };

  let spec = await attempt();
  if (!spec) {
    spec = await attempt(
      "Your previous response was not valid JSON matching the schema. Respond with ONLY the JSON object."
    );
  }

  if (!spec) {
    return {
      spec: state.spec ?? {
        summary: "",
        pages: [],
        dataModels: [],
        authRequired: false,
        integrations: []
      },
      clarify:
        "I couldn't turn that into a clear plan. Can you describe the main thing the app should do and who uses it?"
    };
  }

  return { spec };
}

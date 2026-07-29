/** Extract the first balanced JSON object from a model response. */
export function extractJson(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** Extract a fenced code block body, tolerating language tags and stray prose. */
export function extractCode(text: string): string {
  const fence = text.match(/```[a-zA-Z0-9]*\n([\s\S]*?)```/);
  if (fence) return fence[1].replace(/\s+$/, "");
  return text.trim();
}

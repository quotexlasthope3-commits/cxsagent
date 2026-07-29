import type { FileTree } from "@/lib/pipeline/types";

export interface BuildResult {
  ok: boolean;
  logs: string;
  /** First error found, if any, with best-effort file attribution. */
  error?: { file?: string; message: string };
}

/**
 * Sandbox interface — the single seam for real isolated execution.
 * See README.md. This default implementation is a STUB that does static
 * analysis instead of a real `next build`. Swap for an e2b/WebContainers
 * implementation and the Fixer stage gets real build logs for free.
 */
export interface Sandbox {
  writeFiles(files: FileTree): Promise<void>;
  build(): Promise<BuildResult>;
  previewUrl(): string | null;
}

class StaticAnalysisSandbox implements Sandbox {
  private files: FileTree = {};

  async writeFiles(files: FileTree): Promise<void> {
    this.files = { ...files };
  }

  async build(): Promise<BuildResult> {
    const logs: string[] = ["[stub sandbox] running static analysis (no real next build)"];
    for (const [path, content] of Object.entries(this.files)) {
      if (!path.endsWith(".ts") && !path.endsWith(".tsx")) continue;

      // Unbalanced braces — a common broken-generation signal.
      const open = (content.match(/{/g) ?? []).length;
      const close = (content.match(/}/g) ?? []).length;
      if (open !== close) {
        const msg = `Unbalanced braces in ${path} (${open} open, ${close} close)`;
        logs.push(`ERROR: ${msg}`);
        return { ok: false, logs: logs.join("\n"), error: { file: path, message: msg } };
      }

      // Leftover generation placeholders.
      if (/\.\.\.\s*$|\/\/\s*TODO|Generating…/.test(content)) {
        const msg = `Incomplete implementation left in ${path}`;
        logs.push(`ERROR: ${msg}`);
        return { ok: false, logs: logs.join("\n"), error: { file: path, message: msg } };
      }
    }
    logs.push("Static analysis passed.");
    return { ok: true, logs: logs.join("\n") };
  }

  previewUrl(): string | null {
    // No real dev server in the stub; the UI renders generated output client-side.
    return null;
  }
}

export function createSandbox(): Sandbox {
  return new StaticAnalysisSandbox();
}

"use client";

import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";

const XCA_THEME = {
  base: "vs-dark" as const,
  inherit: true,
  rules: [
    { token: "keyword", foreground: "5B8CFF" },
    { token: "string", foreground: "3DD68C" },
    { token: "comment", foreground: "6B6E73", fontStyle: "italic" },
    { token: "number", foreground: "4FB3D9" },
    { token: "type", foreground: "7BA0FF" }
  ],
  colors: {
    "editor.background": "#0B0C0E",
    "editor.foreground": "#EDEDEF",
    "editorLineNumber.foreground": "#33363A",
    "editor.selectionBackground": "#5B8CFF44",
    "editorCursor.foreground": "#5B8CFF"
  }
};

function languageFor(path: string): string {
  if (path.endsWith(".ts") || path.endsWith(".tsx")) return "typescript";
  if (path.endsWith(".js") || path.endsWith(".mjs")) return "javascript";
  if (path.endsWith(".json")) return "json";
  if (path.endsWith(".css")) return "css";
  if (path.endsWith(".md")) return "markdown";
  return "plaintext";
}

export function CodeTab({
  files,
  onChange
}: {
  files: Record<string, string>;
  onChange: (path: string, content: string) => void;
}) {
  const paths = useMemo(() => Object.keys(files).sort(), [files]);
  const [active, setActive] = useState<string>(paths[0] ?? "");
  const current = active || paths[0] || "";

  if (paths.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <span className="font-mono text-[13px] text-text-muted">No files yet.</span>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {/* File tree — dense, 16px padding. */}
      <div className="w-56 shrink-0 overflow-y-auto border-r border-border-subtle p-2">
        {paths.map((p) => (
          <button
            key={p}
            onClick={() => setActive(p)}
            className={`block w-full truncate rounded-btn px-2 py-1 text-left font-mono text-[12px] transition-colors ${
              p === current
                ? "bg-surface-raised text-text-primary"
                : "text-text-secondary hover:text-text-primary"
            }`}
            title={p}
          >
            {p}
          </button>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <Editor
          height="100%"
          theme="xca-dark"
          path={current}
          language={languageFor(current)}
          value={files[current] ?? ""}
          onChange={(v) => onChange(current, v ?? "")}
          beforeMount={(monaco) => monaco.editor.defineTheme("xca-dark", XCA_THEME)}
          options={{
            fontSize: 13,
            fontFamily: "JetBrains Mono, ui-monospace, monospace",
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            padding: { top: 12 },
            lineNumbersMinChars: 3
          }}
        />
      </div>
    </div>
  );
}

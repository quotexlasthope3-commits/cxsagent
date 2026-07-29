"use client";

import { useEffect, useRef } from "react";

/**
 * Terminal/logs tab. Build output and pipeline stage logs stream here. ANSI
 * accent colors map to the palette (success=green, error=red, stage=accent).
 */
export function TerminalTab({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [lines]);

  function toneOf(line: string): string {
    if (line.startsWith("ERROR")) return "var(--accent-error)";
    if (line.startsWith("▸")) return "var(--accent-primary)";
    if (line.startsWith("＋") || line.includes("passed")) return "var(--accent-success)";
    if (line.startsWith("✎")) return "var(--accent-info)";
    return "var(--text-secondary)";
  }

  return (
    <div ref={ref} className="h-full overflow-y-auto bg-canvas p-4 font-mono text-[13px] leading-6">
      {lines.length === 0 ? (
        <span className="text-text-muted">Logs will appear here during a build.</span>
      ) : (
        lines.map((l, i) => (
          <div key={i} style={{ color: toneOf(l) }} className="whitespace-pre-wrap">
            {l}
          </div>
        ))
      )}
    </div>
  );
}

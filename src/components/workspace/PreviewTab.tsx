"use client";

import { useState } from "react";

type Device = "desktop" | "tablet" | "mobile";

const WIDTHS: Record<Device, string> = {
  desktop: "100%",
  tablet: "768px",
  mobile: "375px"
};

/**
 * Preview tab. In this build there is no real per-project dev server (see
 * src/lib/sandbox), so the preview renders the generated home page as a simple
 * client-side approximation and otherwise points the user to the Code tab.
 * When a real sandbox is wired in, swap the placeholder for its preview URL.
 */
export function PreviewTab({ files }: { files: Record<string, string> }) {
  const [device, setDevice] = useState<Device>("desktop");

  const homePage = files["src/app/page.tsx"];
  const hasProject = Object.keys(files).length > 0;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-end gap-1 border-b border-border-subtle px-3 py-1.5">
        {(["desktop", "tablet", "mobile"] as Device[]).map((d) => (
          <button
            key={d}
            onClick={() => setDevice(d)}
            className={`rounded-btn px-2 py-0.5 font-mono text-[12px] transition-colors ${
              device === d ? "text-accent" : "text-text-muted hover:text-text-secondary"
            }`}
          >
            {d}
          </button>
        ))}
      </div>
      <div className="flex flex-1 items-start justify-center overflow-auto bg-canvas p-4">
        <div
          className="min-h-full border border-border-subtle bg-white transition-all duration-200"
          style={{ width: WIDTHS[device] }}
        >
          {hasProject ? (
            <div className="p-6 text-black">
              <p className="font-mono text-[12px] text-neutral-500">
                Live sandbox preview is stubbed in this build.
              </p>
              <p className="mt-2 text-[13px] text-neutral-700">
                The full project has been generated — open the <b>Code</b> tab to browse
                every file, or download the project as a zip and run it locally with{" "}
                <code className="font-mono">npm install &amp;&amp; npm run dev</code>.
              </p>
              {homePage && (
                <pre className="mt-4 max-h-64 overflow-auto rounded bg-neutral-100 p-3 font-mono text-[11px] text-neutral-800">
                  {homePage.slice(0, 1200)}
                </pre>
              )}
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center">
              <span className="font-mono text-[12px] text-neutral-400">
                Preview appears here once the app is built.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

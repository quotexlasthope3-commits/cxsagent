"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChatPane } from "./ChatPane";
import { CodeTab } from "./CodeTab";
import { PreviewTab } from "./PreviewTab";
import { TerminalTab } from "./TerminalTab";
import { PublishPanel } from "./PublishPanel";
import { useProjectStream } from "./useProjectStream";
import { LoadBar } from "@/components/ui";
import type { ChatMsg, WorkspaceTab } from "./types";

const TABS: { id: WorkspaceTab; label: string }[] = [
  { id: "preview", label: "Preview" },
  { id: "code", label: "Code" },
  { id: "terminal", label: "Terminal" }
];

export function Workspace({
  projectId,
  projectName,
  initialFiles,
  initialMessages
}: {
  projectId: string;
  projectName: string;
  initialFiles: Record<string, string>;
  initialMessages: ChatMsg[];
}) {
  const { state, send } = useProjectStream(projectId, initialMessages, initialFiles);
  const [tab, setTab] = useState<WorkspaceTab>("code");
  const [publishOpen, setPublishOpen] = useState(false);
  const [localFiles, setLocalFiles] = useState(initialFiles);
  const searchParams = useSearchParams();

  // Kick off the first pipeline run from the ?prompt= carried by the dashboard.
  useEffect(() => {
    const prompt = searchParams.get("prompt");
    if (prompt && initialMessages.length === 0) {
      send(prompt);
      // Strip the query so a refresh doesn't re-run.
      window.history.replaceState({}, "", `/project/${projectId}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Merge streamed files over local edits.
  useEffect(() => {
    setLocalFiles((prev) => ({ ...prev, ...state.files }));
  }, [state.files]);

  const files = localFiles;

  async function download() {
    window.location.href = `/api/projects/${projectId}/download`;
  }

  return (
    <div className="flex h-screen flex-col bg-canvas">
      {/* Top bar. */}
      <header className="flex items-center justify-between border-b border-border-subtle px-4 py-2">
        <div className="flex items-center gap-3">
          <Link href="/" className="font-mono text-[13px] text-text-secondary hover:text-text-primary">
            XCA
          </Link>
          <span className="text-text-muted">/</span>
          <span className="font-mono text-[13px] text-text-primary">{projectName}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={download}
            className="rounded-btn border border-border-default bg-surface-raised px-3 py-1.5 text-meta text-text-secondary hover:text-text-primary transition-colors"
          >
            Download zip
          </button>
          <button
            onClick={() => setPublishOpen(true)}
            className="rounded-btn bg-accent px-3 py-1.5 text-meta font-medium text-white hover:bg-accent-hover transition-colors"
          >
            Publish
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Chat pane — 380px fixed. */}
        <aside className="w-[380px] shrink-0 border-r border-border-subtle">
          <ChatPane
            messages={state.messages}
            reasoning={state.reasoning}
            stage={state.stage}
            busy={state.busy}
            onSend={send}
          />
        </aside>

        {/* Workspace — tabbed. */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-1 border-b border-border-subtle px-3">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`relative px-3 py-2.5 text-meta transition-colors ${
                  tab === t.id ? "text-text-primary" : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {t.label}
                {tab === t.id && (
                  <span className="absolute inset-x-2 -bottom-px h-0.5 bg-accent" />
                )}
              </button>
            ))}
          </div>
          <LoadBar active={state.busy} />
          <div className="min-h-0 flex-1">
            {tab === "preview" && <PreviewTab files={files} />}
            {tab === "code" && (
              <CodeTab
                files={files}
                onChange={(p, c) => setLocalFiles((prev) => ({ ...prev, [p]: c }))}
              />
            )}
            {tab === "terminal" && <TerminalTab lines={state.terminal} />}
          </div>
        </main>
      </div>

      {publishOpen && <PublishPanel onClose={() => setPublishOpen(false)} onDownload={download} />}
    </div>
  );
}

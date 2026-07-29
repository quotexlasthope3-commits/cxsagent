"use client";

import { useState } from "react";
import { Button, StatusDot } from "@/components/ui";

/**
 * Publish panel — numbered connect-flow steps (GitHub → Railway → Deploy) per
 * the UI spec: a horizontal numbered progress line, not a cutesy wizard.
 *
 * The GitHub/Railway OAuth auto-deploy flow is stubbed in this build (see
 * src/app/api/deploy). Per the BYO-Deploy spec, the download-zip + manual git
 * path is always available and fully works — the user is never blocked from
 * getting their code.
 */
export function PublishPanel({
  onClose,
  onDownload
}: {
  onClose: () => void;
  onDownload: () => void;
}) {
  const [step] = useState(1);
  const steps = ["Connect GitHub", "Connect Railway", "Deploy"];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="w-[520px] rounded-modal border border-border-default bg-surface-raised p-6 shadow-float"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-h2">Publish</h2>
        <p className="mt-1 text-meta text-text-secondary">
          Deploy to your own GitHub + Railway accounts, or export the code directly.
        </p>

        {/* Numbered progress line. */}
        <div className="mt-5 flex items-center">
          {steps.map((s, i) => (
            <div key={s} className="flex flex-1 items-center">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full border text-[12px] font-mono ${
                    i + 1 <= step
                      ? "border-accent text-accent"
                      : "border-border-default text-text-muted"
                  }`}
                >
                  {i + 1}
                </span>
                <span className="text-meta text-text-secondary">{s}</span>
              </div>
              {i < steps.length - 1 && <div className="mx-2 h-px flex-1 bg-border-default" />}
            </div>
          ))}
        </div>

        {/* Connection status. */}
        <div className="mt-5 space-y-2">
          <ConnectionRow label="GitHub" connected={false} />
          <ConnectionRow label="Railway" connected={false} />
        </div>

        <div className="mt-5 rounded-card border border-border-subtle bg-canvas p-3">
          <p className="text-meta text-text-secondary">
            Connect-and-deploy (OAuth) is not enabled in this build. Your code is always
            yours — download the zip and push it to a new repo, then deploy on Railway.
          </p>
        </div>

        <div className="mt-5 flex justify-between">
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button variant="primary" onClick={onDownload}>
            Download zip
          </Button>
        </div>
      </div>
    </div>
  );
}

function ConnectionRow({ label, connected }: { label: string; connected: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-btn border border-border-subtle bg-surface px-3 py-2">
      <span className="text-meta text-text-primary">{label}</span>
      <span className="inline-flex items-center gap-1.5 rounded-btn bg-surface-raised px-2 py-0.5 text-[12px]">
        <StatusDot status={connected ? "live" : "idle"} />
        <span style={{ color: connected ? "var(--accent-success)" : "var(--text-muted)" }}>
          {connected ? "Connected" : "Not connected"}
        </span>
      </span>
    </div>
  );
}

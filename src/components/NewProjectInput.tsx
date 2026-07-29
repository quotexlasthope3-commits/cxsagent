"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, LoadBar } from "./ui";

export function NewProjectInput() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    const prompt = value.trim();
    if (!prompt || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt })
      });
      if (!res.ok) throw new Error(`Failed to create project (${res.status})`);
      const { id } = await res.json();
      // Carry the initial prompt so the workspace kicks off the first run.
      router.push(`/project/${id}?prompt=${encodeURIComponent(prompt)}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="rounded-bubble border border-border-default bg-surface-raised p-2">
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) create();
          }}
          rows={3}
          placeholder="Build me a CRM for my ad agency with client tracking and invoice reminders…"
          className="w-full resize-none bg-transparent px-2 py-1.5 text-body text-text-primary placeholder:text-text-muted focus:outline-none"
        />
        <div className="flex items-center justify-between px-1 pt-1">
          <span className="text-[12px] text-text-muted font-mono">⌘/Ctrl + Enter</span>
          <Button variant="primary" onClick={create} disabled={busy || !value.trim()}>
            {busy ? "Creating…" : "Create project"}
          </Button>
        </div>
      </div>
      <div className="mt-1">
        <LoadBar active={busy} />
      </div>
      {error && <p className="mt-1 text-meta text-error">{error}</p>}
    </div>
  );
}

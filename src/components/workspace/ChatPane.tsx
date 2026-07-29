"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import type { ChatMsg } from "./types";

const QUICK_ACTIONS = ["Add page", "Connect database", "Fix bug", "Redesign UI"];

export function ChatPane({
  messages,
  reasoning,
  stage,
  busy,
  onSend
}: {
  messages: ChatMsg[];
  reasoning: string[];
  stage: string | null;
  busy: boolean;
  onSend: (prompt: string) => void;
}) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showReasoning, setShowReasoning] = useState(true);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, reasoning]);

  function submit() {
    const v = input.trim();
    if (!v || busy) return;
    onSend(v);
    setInput("");
  }

  return (
    <div className="flex h-full w-full flex-col bg-surface">
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] rounded-bubble bg-surface-raised px-3 py-2 text-body">
                {m.content}
              </div>
            </div>
          ) : (
            <div key={i} className="border-l-2 pl-3" style={{ borderColor: "var(--accent-primary)" }}>
              <div className="whitespace-pre-wrap text-body text-text-primary">{m.content}</div>
            </div>
          )
        )}

        {/* Streaming reasoning steps: collapsed monospace lines, not a shimmer block. */}
        {reasoning.length > 0 && (
          <div className="rounded-btn border border-border-subtle bg-canvas px-3 py-2">
            <button
              onClick={() => setShowReasoning((v) => !v)}
              className="flex w-full items-center justify-between text-[12px] font-mono text-text-muted"
            >
              <span>{stage ?? "reasoning"}</span>
              <span>{showReasoning ? "collapse" : "expand"}</span>
            </button>
            {showReasoning && (
              <div className="mt-2 space-y-1">
                {reasoning.slice(-8).map((r, i) => (
                  <div key={i} className="font-mono text-[12px] text-text-secondary">
                    {r}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-border-subtle p-3">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {QUICK_ACTIONS.map((q) => (
            <button
              key={q}
              onClick={() => setInput((v) => (v ? v + " " : "") + q.toLowerCase())}
              className="rounded-btn border border-border-default bg-surface-raised px-2 py-0.5 text-[12px] text-text-secondary hover:text-text-primary transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
        <div className="rounded-bubble border border-border-default bg-surface-raised p-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={2}
            placeholder="Ask for a change…"
            className="w-full resize-none bg-transparent px-1 py-0.5 text-body placeholder:text-text-muted focus:outline-none"
          />
          <div className="flex justify-end pt-1">
            <Button variant="primary" onClick={submit} disabled={busy || !input.trim()}>
              {busy ? "Working…" : "Send"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

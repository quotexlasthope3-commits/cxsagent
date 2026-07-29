"use client";

import { useCallback, useRef, useState } from "react";
import type { ChatMsg } from "./types";

export interface StreamState {
  messages: ChatMsg[];
  reasoning: string[];
  stage: string | null;
  files: Record<string, string>;
  terminal: string[];
  busy: boolean;
  error: string | null;
}

/**
 * Drives a pipeline run over SSE. Consumes PipelineEvents from
 * /api/projects/[id]/generate and maps them onto chat/reasoning/file/terminal
 * state. The frontend never knows which model served any token.
 */
export function useProjectStream(
  projectId: string,
  initialMessages: ChatMsg[],
  initialFiles: Record<string, string>
) {
  const [state, setState] = useState<StreamState>({
    messages: initialMessages,
    reasoning: [],
    stage: null,
    files: initialFiles,
    terminal: [],
    busy: false,
    error: null
  });
  const assistantBuf = useRef("");

  const send = useCallback(
    async (prompt: string) => {
      assistantBuf.current = "";
      setState((s) => ({
        ...s,
        busy: true,
        error: null,
        reasoning: [],
        stage: null,
        messages: [...s.messages, { role: "user", content: prompt }]
      }));

      try {
        const res = await fetch(`/api/projects/${projectId}/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt })
        });
        if (!res.body) throw new Error("No response stream");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() ?? "";
          for (const chunk of chunks) {
            const line = chunk.split("\n").find((l) => l.startsWith("data:"));
            if (!line) continue;
            try {
              handleEvent(JSON.parse(line.slice(5).trim()));
            } catch {
              /* skip malformed frame */
            }
          }
        }
      } catch (e) {
        setState((s) => ({ ...s, error: (e as Error).message, busy: false }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projectId]
  );

  function handleEvent(ev: any) {
    setState((s) => {
      switch (ev.type) {
        case "stage":
          return { ...s, stage: ev.label, terminal: [...s.terminal, `▸ ${ev.label}`] };
        case "reasoning":
          return { ...s, reasoning: [...s.reasoning, ev.text] };
        case "file":
          return {
            ...s,
            terminal: [...s.terminal, `${ev.action === "create" ? "＋" : "✎"} ${ev.path}`]
          };
        case "file_content":
          return { ...s, files: { ...s.files, [ev.path]: ev.content } };
        case "chat": {
          assistantBuf.current += ev.delta;
          const msgs = [...s.messages];
          const last = msgs[msgs.length - 1];
          if (last && last.role === "assistant") {
            msgs[msgs.length - 1] = { role: "assistant", content: assistantBuf.current };
          } else {
            msgs.push({ role: "assistant", content: assistantBuf.current });
          }
          return { ...s, messages: msgs };
        }
        case "clarify":
          return {
            ...s,
            messages: [...s.messages, { role: "assistant", content: ev.question }],
            busy: false,
            stage: null
          };
        case "error":
          return {
            ...s,
            terminal: [...s.terminal, `ERROR: ${ev.message}`],
            error: ev.message,
            busy: false,
            stage: null
          };
        case "done":
          assistantBuf.current = "";
          return { ...s, busy: false, stage: null };
        default:
          return s;
      }
    });
  }

  return { state, send };
}

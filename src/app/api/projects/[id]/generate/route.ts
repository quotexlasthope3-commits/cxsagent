import { NextRequest } from "next/server";
import { runPipeline } from "@/lib/pipeline";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * SSE endpoint that runs the full agent pipeline and streams PipelineEvents to
 * the client. Each event is one `data:` frame. The frontend's useProjectStream
 * hook maps these onto chat/reasoning/file/terminal state.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { prompt } = await req.json();
  if (!prompt || typeof prompt !== "string") {
    return new Response("prompt is required", { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      try {
        for await (const event of runPipeline(params.id, prompt)) {
          send(event);
        }
      } catch (err) {
        send({ type: "error", message: (err as Error).message });
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    }
  });
}

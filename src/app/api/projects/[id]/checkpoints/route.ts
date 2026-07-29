import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { rollbackTo } from "@/lib/pipeline";

export const dynamic = "force-dynamic";

/** List checkpoints for a project (newest first). */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const checkpoints = await prisma.checkpoint.findMany({
    where: { projectId: params.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, label: true, createdAt: true }
  });
  return NextResponse.json({ checkpoints });
}

/** Roll back to a checkpoint: restores fileTree + spec, no pipeline re-run. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { checkpointId } = await req.json();
  if (!checkpointId) {
    return NextResponse.json({ error: "checkpointId is required" }, { status: 400 });
  }
  try {
    await rollbackTo(params.id, checkpointId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}

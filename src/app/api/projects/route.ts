import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

function deriveName(prompt: string): string {
  const first = prompt.trim().split(/\s+/).slice(0, 6).join(" ");
  return first.length > 3 ? first.slice(0, 48) : "New project";
}

export async function POST(req: NextRequest) {
  try {
    const { prompt } = await req.json();
    if (!prompt || typeof prompt !== "string") {
      return NextResponse.json({ error: "prompt is required" }, { status: 400 });
    }
    const project = await prisma.project.create({
      data: { name: deriveName(prompt), description: prompt.slice(0, 500) }
    });
    return NextResponse.json({ id: project.id });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function GET() {
  try {
    const projects = await prisma.project.findMany({
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, updatedAt: true }
    });
    return NextResponse.json({ projects });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

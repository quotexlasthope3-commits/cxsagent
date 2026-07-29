import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  let db = "unknown";
  try {
    await prisma.$queryRaw`SELECT 1`;
    db = "ok";
  } catch {
    db = "unreachable";
  }
  return NextResponse.json({
    status: "ok",
    db,
    openrouter: process.env.OPENROUTER_API_KEY ? "configured" : "missing",
    time: new Date().toISOString()
  });
}

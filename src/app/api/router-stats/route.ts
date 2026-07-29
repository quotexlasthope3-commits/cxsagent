import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { registry } from "@/lib/router";

export const dynamic = "force-dynamic";

/**
 * Router observability endpoint: per-model success rates, latency, fallback
 * depth over the last 24h, plus live registry health. Data source for tuning
 * task-class rankings over time.
 */

// Inference-friendly: const results inside, so Prisma's groupBy overloads
// resolve without a contextual type from a pre-declared variable.
async function loadCallStats(since: Date) {
  try {
    const stats = await prisma.modelStat.groupBy({
      by: ["modelId", "taskClass"],
      where: { createdAt: { gte: since } },
      _count: { _all: true },
      _avg: { latencyMs: true, fallbackDepth: true }
    });
    const successCounts = await prisma.modelStat.groupBy({
      by: ["modelId", "success"],
      where: { createdAt: { gte: since } },
      _count: { _all: true }
    });
    return { stats, successCounts };
  } catch {
    // DB not ready — still return live registry state.
    return { stats: [], successCounts: [] };
  }
}

export async function GET() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const { stats, successCounts } = await loadCallStats(since);

  await registry.ensureSynced().catch(() => {});
  const models = registry.all().map((m) => ({
    id: m.id,
    contextLength: m.contextLength,
    avgLatencyMs: Math.round(m.avgLatencyMs),
    successRate: Number(m.successRate.toFixed(3)),
    callCount: m.callCount,
    rateLimited: registry.isRateLimited(m),
    unhealthy: registry.isUnhealthy(m)
  }));

  return NextResponse.json({ window: "24h", callStats: stats, successCounts, registry: models });
}

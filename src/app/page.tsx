import Link from "next/link";
import { prisma } from "@/lib/db";
import { NewProjectInput } from "@/components/NewProjectInput";
import { StatusDot } from "@/components/ui";

export const dynamic = "force-dynamic";

const TEMPLATES = [
  "SaaS starter",
  "E-commerce",
  "Dashboard",
  "Telegram bot",
  "Landing page",
  "CRM"
];

export default async function HomePage() {
  let projects: { id: string; name: string; updatedAt: Date }[] = [];
  try {
    projects = await prisma.project.findMany({
      orderBy: { updatedAt: "desc" },
      take: 24,
      select: { id: true, name: true, updatedAt: true }
    });
  } catch {
    // DB not migrated yet — show the empty dashboard rather than crashing.
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[15px] font-semibold tracking-tight">XCA</span>
          <span className="text-text-secondary text-[15px]">AGENT</span>
        </div>
        <a
          href="https://openrouter.ai/keys"
          target="_blank"
          rel="noreferrer"
          className="text-meta text-text-secondary hover:text-text-primary transition-colors"
        >
          Powered by free OpenRouter models
        </a>
      </header>

      {/* Hero — left-aligned, no gradient blob, real product framing. */}
      <section className="mx-auto max-w-5xl px-6 pt-16 pb-10">
        <h1 className="text-h1 max-w-2xl">
          Describe an app. Watch XCA Agent build it.
        </h1>
        <p className="text-text-secondary mt-3 max-w-xl text-body">
          One text box. Plain language in, a working Next.js app out — planned, coded,
          and reviewed by an agent pipeline running on rotated free models. Full code,
          no lock-in, download or deploy.
        </p>

        <div className="mt-8 max-w-2xl">
          <NewProjectInput />
          <div className="mt-3 flex flex-wrap gap-2">
            {TEMPLATES.map((t) => (
              <span
                key={t}
                className="rounded-btn border border-border-default bg-surface px-2.5 py-1 text-[12px] text-text-secondary font-mono"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Project gallery. */}
      <section className="mx-auto max-w-5xl px-6 pb-24">
        <h2 className="text-h2 mb-4">Projects</h2>
        {projects.length === 0 ? (
          <div className="rounded-card border border-dashed border-border-default px-6 py-12 text-center">
            <p className="text-text-secondary">No projects yet. Start one above.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <Link
                key={p.id}
                href={`/project/${p.id}`}
                className="group rounded-card border border-border-subtle bg-surface p-4 transition-colors hover:border-border-default"
              >
                <div className="flex aspect-video items-center justify-center rounded-btn border border-border-subtle bg-canvas">
                  <span className="font-mono text-[12px] text-text-muted">preview</span>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="truncate font-mono text-[13px] text-text-primary">
                    {p.name}
                  </span>
                  <StatusDot status="idle" />
                </div>
                <span className="text-[12px] text-text-muted">
                  {new Date(p.updatedAt).toLocaleDateString()}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

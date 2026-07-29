# XCA AGENT

An AI "vibe coding" platform: describe an app in plain language, and XCA plans it, writes the code, streams the build into a chat pane, shows the files in a Monaco editor, and lets you download the result as a zip. The AI generation layer runs on **free OpenRouter models**, rotated and load-balanced through an internal model router so the platform never depends on a single paid model.

This repository is a **deployable foundation**, not the full multi-month product. Read the "Scope & honesty" section before deploying.

---

## What actually works in this build

- **Model Router** (`src/lib/router`) — live-syncs the free-model list from OpenRouter's `/models` endpoint (`pricing.prompt == "0"`), ranks models per task class, and calls `router.generate()` with priority fallback, exponential backoff on 429s, a circuit breaker, health tracking, and token streaming. Nothing else in the app calls OpenRouter directly.
- **Agent Pipeline** (`src/lib/pipeline`) — Planner → Scaffolder → Coder → Explainer stages that thread a single `ProjectState` object, persist after each stage, and stream a narrated build into the chat pane over SSE.
- **Workspace UI** (`src/app/project/[id]`) — chat pane, tabbed Preview / Code / Terminal, Monaco editor with a custom theme matching the design tokens, live file tree.
- **Dashboard** — project gallery, new-project input.
- **Persistence** — Prisma + Postgres for projects, files, chat history, checkpoints, and per-call model stats.
- **Export** — download any project as a zip (`/api/projects/[id]/download`).
- **Design system** — the full token set from the UI/UX spec (blue accent, dark-first, no AI-slop patterns) as CSS variables + Tailwind config.

## What is intentionally stubbed (documented, not faked)

These pieces from the master prompts require infrastructure that cannot live inside a downloadable zip, so they are stubbed with clear TODOs:

- **True sandboxed execution** (Firecracker / e2b / WebContainers) — the "Preview" tab renders generated HTML/React output where possible and otherwise shows the generated code; there is no real per-project microVM in this build. See `src/lib/sandbox/README.md`.
- **GitHub + Railway OAuth auto-deploy** — the connect-and-deploy flow is scaffolded as an API stub. Per the BYO-Deploy spec, the **download-zip + manual git instructions** path is always available and fully works. See `src/app/api/deploy`.
- **BullMQ + Redis queue** — the router's queueing/concurrency-cap layer is implemented in-process; swapping in Redis/BullMQ is a documented extension point.

---

## Deploy to Railway

1. Push this repo to GitHub (new repo).
2. On [Railway](https://railway.app): **New Project → Deploy from GitHub repo**, pick this repo.
3. Add a **PostgreSQL** service (Railway → New → Database → PostgreSQL). Railway auto-injects `DATABASE_URL`.
4. Add environment variables to the app service:
   - `OPENROUTER_API_KEY` — from https://openrouter.ai/keys
   - `NEXT_PUBLIC_APP_URL` — your Railway public URL (e.g. `https://xca-agent.up.railway.app`)
5. Deploy. The start command runs `prisma db push` automatically to create tables, then boots Next.js.

Health check: `GET /api/health`.

## Run locally

```bash
npm install
cp .env.example .env      # fill in OPENROUTER_API_KEY + DATABASE_URL
npm run db:push
npm run dev
```

Open http://localhost:3000.

---

## Scope & honesty

The five master prompts describe a Lovable/Bolt-scale product (isolated microVM sandboxes, live container hot-reload, self-healing build loops, full OAuth deploy on the user's own accounts). That is a multi-month effort for a team, and the sandbox-execution piece genuinely cannot be made production-safe inside a zip. This build implements the **core differentiators and the full end-to-end chat→plan→code→view→export loop** honestly, and clearly marks every stubbed subsystem so you know exactly what to build next rather than discovering gaps in production.

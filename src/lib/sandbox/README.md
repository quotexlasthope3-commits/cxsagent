# Sandbox subsystem — STUB

The master prompt calls for each project to run in an isolated container/microVM
(Firecracker, e2b.dev, or WebContainers) exposing a filesystem, package installer,
dev server, and a live preview URL, with auto-heal (capture stderr → agent → patch → rerun).

**This cannot be made production-safe inside a downloadable zip**, so this build ships a
stub with a clean interface (`index.ts`) that the pipeline uses. The stub:

- Holds the in-memory file tree.
- "Builds" by running a lightweight static analysis pass (checks for obvious syntax
  issues / unresolved imports) instead of a real `next build`.
- Renders the Preview tab from generated output client-side where possible.

## To make this real, implement `Sandbox` against one of:

1. **e2b.dev** (`@e2b/code-interpreter`) — easiest path to a real remote sandbox with a
   dev server and a public preview URL. Recommended first step.
2. **WebContainers** (`@webcontainer/api`) — browser-only, great for pure JS/TS Next.js
   previews, no server cost. Limited to what runs in-browser.
3. **Firecracker microVMs** — full isolation, most work, needs host infra.

The `Sandbox` interface in `index.ts` is the single seam — swap the implementation and
the Agent Pipeline's Fixer stage gets real build logs automatically.

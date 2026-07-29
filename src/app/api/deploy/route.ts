import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * BYO Deploy — STUB.
 *
 * The full subsystem (per xca-agent-byo-deploy-prompt.md) requires:
 *  1. A GitHub OAuth App (scopes: repo, read:user) + encrypted token storage
 *  2. Railway OAuth or user-pasted API token + encrypted storage
 *  3. POST /user/repos to create the repo, push the file tree as initial commit
 *  4. Railway GraphQL API: create project → create GitHub-linked service →
 *     set env vars → poll deployment status → return live URL
 *  5. Re-deploy path: commit+push only, Railway auto-deploys via webhook
 *
 * None of that can ship in this zip without your own OAuth app credentials.
 * The always-available fallback (download zip + manual git push) is fully
 * implemented at /api/projects/[id]/download — users are never blocked from
 * getting their code.
 */
export async function POST() {
  return NextResponse.json(
    {
      error: "not_implemented",
      message:
        "Connect-and-deploy is not enabled in this build. Download the zip, push it to a new GitHub repo, and deploy on Railway (New Project → Deploy from GitHub repo).",
      manualSteps: [
        "Download the project zip and extract it",
        "git init && git add -A && git commit -m 'Initial commit'",
        "Create a new GitHub repo and push",
        "On Railway: New Project → Deploy from GitHub repo",
        "Add required env vars, then deploy"
      ]
    },
    { status: 501 }
  );
}

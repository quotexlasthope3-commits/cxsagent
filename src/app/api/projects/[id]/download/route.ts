import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Download the project's current file tree as a zip. This is the always-available
 * export path — per the BYO-Deploy spec, the user is never blocked from getting
 * their code, whether or not deploy accounts are connected.
 */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const project = await prisma.project.findUnique({
    where: { id: params.id },
    include: { files: true }
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const zip = new JSZip();
  for (const f of project.files) {
    zip.file(f.path, f.content);
  }
  if (project.files.length === 0) {
    zip.file("README.md", `# ${project.name}\n\nNo files generated yet.\n`);
  }

  const blob = await zip.generateAsync({ type: "uint8array" });
  const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";

  return new Response(Buffer.from(blob), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}.zip"`
    }
  });
}

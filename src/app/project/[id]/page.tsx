import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { Workspace } from "@/components/workspace/Workspace";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: { id: string } }) {
  let project;
  try {
    project = await prisma.project.findUnique({
      where: { id: params.id },
      include: {
        files: { orderBy: { path: "asc" } },
        messages: { orderBy: { createdAt: "asc" } }
      }
    });
  } catch {
    notFound();
  }
  if (!project) notFound();

  const files: Record<string, string> = {};
  for (const f of project.files) files[f.path] = f.content;

  return (
    <Workspace
      projectId={project.id}
      projectName={project.name}
      initialFiles={files}
      initialMessages={project.messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content
      }))}
    />
  );
}

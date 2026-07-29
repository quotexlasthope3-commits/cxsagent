import { prisma } from "@/lib/db";
import type { ProjectSpec, ProjectState, FileTree } from "./types";

/** Load a ProjectState from Postgres. */
export async function loadState(projectId: string): Promise<ProjectState> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { files: true, messages: { orderBy: { createdAt: "asc" } } }
  });
  if (!project) throw new Error(`Project ${projectId} not found`);

  const fileTree: FileTree = {};
  for (const f of project.files) fileTree[f.path] = f.content;

  return {
    projectId,
    spec: (project.spec as unknown as ProjectSpec) ?? null,
    fileTree,
    chatHistory: project.messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content
    })),
    lastBuildLogs: null,
    lastError: null,
    checkpointId: null
  };
}

/**
 * Persist a ProjectState after a stage completes so a crash mid-pipeline
 * doesn't lose progress. Files are upserted by (projectId, path).
 */
export async function persistState(state: ProjectState): Promise<void> {
  await prisma.project.update({
    where: { id: state.projectId },
    data: { spec: (state.spec as unknown as object) ?? undefined }
  });

  for (const [path, content] of Object.entries(state.fileTree)) {
    await prisma.projectFile.upsert({
      where: { projectId_path: { projectId: state.projectId, path } },
      create: { projectId: state.projectId, path, content },
      update: { content }
    });
  }
}

export async function appendMessage(
  projectId: string,
  role: "user" | "assistant",
  content: string
): Promise<void> {
  await prisma.chatMessage.create({ data: { projectId, role, content } });
}

/** Snapshot the full file tree + spec as a rollback-able checkpoint. */
export async function saveCheckpoint(
  state: ProjectState,
  label: string
): Promise<string> {
  const cp = await prisma.checkpoint.create({
    data: {
      projectId: state.projectId,
      label,
      files: state.fileTree as unknown as object,
      spec: (state.spec as unknown as object) ?? undefined
    }
  });
  return cp.id;
}

/** Restore fileTree + spec from a checkpoint. No pipeline re-run needed. */
export async function rollbackTo(projectId: string, checkpointId: string): Promise<void> {
  const cp = await prisma.checkpoint.findUnique({ where: { id: checkpointId } });
  if (!cp || cp.projectId !== projectId) throw new Error("Checkpoint not found");

  const files = cp.files as unknown as FileTree;

  await prisma.projectFile.deleteMany({ where: { projectId } });
  for (const [path, content] of Object.entries(files)) {
    await prisma.projectFile.create({ data: { projectId, path, content } });
  }
  await prisma.project.update({
    where: { id: projectId },
    data: { spec: (cp.spec as unknown as object) ?? undefined }
  });
}

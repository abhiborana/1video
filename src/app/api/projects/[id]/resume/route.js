import { NextResponse } from "next/server";
import { isResumable, toProjectSummary } from "@/lib/project-progress";
import { resumePipeline, isPipelineActive } from "@/lib/pipeline/run";
import { reconcileScenes } from "@/lib/pipeline/reconcile-scenes";
import {
  ProjectCorruptError,
  projectExists,
  readProject,
} from "@/lib/storage/project-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_request, { params }) {
  const { id } = await params;

  if (!(await projectExists(id))) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  if (isPipelineActive(id)) {
    return NextResponse.json(
      { error: "Pipeline is already running for this project" },
      { status: 409 },
    );
  }

  let project;
  try {
    project = await readProject(id);
  } catch (error) {
    if (error instanceof ProjectCorruptError) {
      project = await reconcileScenes(id);
    } else {
      throw error;
    }
  }

  if (!isResumable(project)) {
    return NextResponse.json(
      { error: "Project is not resumable" },
      { status: 400 },
    );
  }

  await reconcileScenes(id);

  resumePipeline(id).catch(() => {
    // errors persisted in project.json by resumePipeline
  });

  const updated = await readProject(id);

  return NextResponse.json({
    project: {
      ...updated,
      ...toProjectSummary(updated, { pipelineActive: true }),
    },
  });
}

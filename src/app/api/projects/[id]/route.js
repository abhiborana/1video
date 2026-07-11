import { NextResponse } from "next/server";
import { toProjectSummary } from "@/lib/project-progress";
import { isPipelineActive } from "@/lib/pipeline/run";
import { ProjectCorruptError, readProject } from "@/lib/storage/project-store";
import { reconcileScenes } from "@/lib/pipeline/reconcile-scenes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request, { params }) {
  const { id } = await params;

  try {
    const project = await readProject(id);
    return NextResponse.json({
      project: {
        ...project,
        ...toProjectSummary(project, { pipelineActive: isPipelineActive(id) }),
      },
    });
  } catch (error) {
    if (error instanceof ProjectCorruptError) {
      try {
        const project = await reconcileScenes(id);
        return NextResponse.json({
          project: {
            ...project,
            ...toProjectSummary(project, { pipelineActive: isPipelineActive(id) }),
          },
        });
      } catch {
        return NextResponse.json({ error: "Project not found" }, { status: 404 });
      }
    }
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
}

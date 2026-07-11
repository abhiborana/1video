import { NextResponse } from "next/server";
import { runPipeline } from "@/lib/pipeline/run";
import { createProject, listProjects } from "@/lib/storage/project-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const projects = await listProjects();
  return NextResponse.json({ projects });
}

export async function POST(request) {
  const body = await request.json();
  const { prompt, aspectRatio = "16:9", showWatermark = true } = body;

  if (!prompt?.trim()) {
    return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
  }

  if (!["16:9", "9:16"].includes(aspectRatio)) {
    return NextResponse.json({ error: "Invalid aspect ratio" }, { status: 400 });
  }

  const project = await createProject({
    prompt: prompt.trim(),
    aspectRatio,
    showWatermark: Boolean(showWatermark),
  });

  runPipeline(project.id).catch(() => {
    // errors persisted in project.json by runPipeline
  });

  return NextResponse.json({ project }, { status: 201 });
}

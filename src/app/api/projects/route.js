import { NextResponse } from "next/server";
import { DEFAULT_SUBTITLE_FONT, SUBTITLE_FONT_IDS } from "@/lib/constants";
import { getActivePipelineIds, runPipeline } from "@/lib/pipeline/run";
import { createProject, listProjects } from "@/lib/storage/project-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const projects = await listProjects({ pipelineActiveIds: getActivePipelineIds() });
  return NextResponse.json({ projects });
}

export async function POST(request) {
  const body = await request.json();
  const {
    prompt,
    aspectRatio = "16:9",
    showWatermark = true,
    showSubtitles = true,
    subtitleFont = DEFAULT_SUBTITLE_FONT,
  } = body;

  if (!prompt?.trim()) {
    return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
  }

  if (!["16:9", "9:16"].includes(aspectRatio)) {
    return NextResponse.json({ error: "Invalid aspect ratio" }, { status: 400 });
  }

  const resolvedFont = SUBTITLE_FONT_IDS.includes(subtitleFont)
    ? subtitleFont
    : DEFAULT_SUBTITLE_FONT;

  const project = await createProject({
    prompt: prompt.trim(),
    aspectRatio,
    showWatermark: Boolean(showWatermark),
    showSubtitles: Boolean(showSubtitles),
    subtitleFont: resolvedFont,
  });

  runPipeline(project.id).catch(() => {
    // errors persisted in project.json by runPipeline
  });

  return NextResponse.json({ project }, { status: 201 });
}

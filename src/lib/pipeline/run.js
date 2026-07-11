import "server-only";

import { generateScript } from "@/lib/ai/script";
import { buildCaptions } from "@/lib/pipeline/build-captions";
import { generateAssets } from "@/lib/pipeline/generate-assets";
import { renderVideo } from "@/lib/pipeline/render-video";
import {
  readProject,
  setProjectFailed,
  updateProject,
} from "@/lib/storage/project-store";

async function runScriptStep(projectId) {
  const project = await readProject(projectId);
  await updateProject(projectId, { status: "script_generating", error: null, failedStep: null });

  const scenes = await generateScript({
    prompt: project.prompt,
    aspectRatio: project.aspectRatio,
  });

  await updateProject(projectId, {
    status: "script_ready",
    scenes: scenes.map((scene) => ({
      ...scene,
      status: "pending",
      durationSec: null,
      error: null,
    })),
  });
}

export async function runPipeline(projectId) {
  try {
    await runScriptStep(projectId);
    await generateAssets(projectId);
    await buildCaptions(projectId);
    await renderVideo(projectId);
  } catch (error) {
    const project = await readProject(projectId);
    if (project.status !== "failed") {
      await setProjectFailed(projectId, error, project.status);
    }
    throw error;
  }
}

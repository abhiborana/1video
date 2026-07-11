import "server-only";

import { generateScript } from "@/lib/ai/script";
import { logPipeline } from "@/lib/logging/pipeline-logger";
import { buildCaptions } from "@/lib/pipeline/build-captions";
import { generateAssets } from "@/lib/pipeline/generate-assets";
import { renderVideo } from "@/lib/pipeline/render-video";
import {
  readProject,
  setProjectFailed,
  updateProject,
} from "@/lib/storage/project-store";
import { appendUsageCall } from "@/lib/usage/usage-store";

async function runScriptStep(projectId) {
  const project = await readProject(projectId);
  await updateProject(projectId, { status: "script_generating", error: null, failedStep: null });

  await logPipeline(projectId, {
    step: "script_generating",
    message: "Generating script",
    meta: { prompt: project.prompt.slice(0, 80) },
  });

  const scriptResult = await generateScript({
    prompt: project.prompt,
    aspectRatio: project.aspectRatio,
  });

  await appendUsageCall(projectId, {
    step: "script",
    model: scriptResult.model,
    usage: scriptResult.usage,
    sceneIndex: null,
    durationMs: scriptResult.durationMs,
  });

  await updateProject(projectId, {
    status: "script_ready",
    scenes: scriptResult.scenes.map((scene) => ({
      ...scene,
      status: "pending",
      durationSec: null,
      error: null,
    })),
  });

  await logPipeline(projectId, {
    step: "script_ready",
    message: `Script ready with ${scriptResult.scenes.length} scenes`,
    meta: { sceneCount: scriptResult.scenes.length },
  });
}

export async function runPipeline(projectId) {
  await logPipeline(projectId, { step: "pipeline", message: "Pipeline started" });

  try {
    await runScriptStep(projectId);
    await generateAssets(projectId);
    await buildCaptions(projectId);
    await renderVideo(projectId);

    await logPipeline(projectId, { step: "pipeline", message: "Pipeline completed" });
  } catch (error) {
    const project = await readProject(projectId);
    const message = error instanceof Error ? error.message : String(error);

    await logPipeline(projectId, {
      level: "error",
      step: project.status,
      message: `Pipeline failed: ${message}`,
      meta: { failedStep: project.failedStep ?? project.status },
    });

    if (project.status !== "failed") {
      await setProjectFailed(projectId, error, project.status);
    }
    throw error;
  }
}

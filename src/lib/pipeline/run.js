import "server-only";

import { access } from "node:fs/promises";
import { generateScript } from "@/lib/ai/script";
import { logPipeline } from "@/lib/logging/pipeline-logger";
import { buildCaptions } from "@/lib/pipeline/build-captions";
import { generateAssets } from "@/lib/pipeline/generate-assets";
import {
  hasIncompleteScenes,
  reconcileScenes,
} from "@/lib/pipeline/reconcile-scenes";
import { renderVideo } from "@/lib/pipeline/render-video";
import {
  getCaptionsPath,
  getOutputPath,
  readProject,
  setProjectFailed,
  updateProject,
} from "@/lib/storage/project-store";
import { appendUsageCall } from "@/lib/usage/usage-store";

const activePipelines = new Set();

export function isPipelineActive(projectId) {
  return activePipelines.has(projectId);
}

export function getActivePipelineIds() {
  return new Set(activePipelines);
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function captionsExist(projectId) {
  return fileExists(getCaptionsPath(projectId));
}

async function outputExists(projectId) {
  return fileExists(getOutputPath(projectId));
}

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

async function executePipeline(projectId, { resume = false } = {}) {
  if (activePipelines.has(projectId)) {
    await logPipeline(projectId, {
      level: "warn",
      step: "pipeline",
      message: "Pipeline already running for this project",
    });
    return;
  }

  activePipelines.add(projectId);

  try {
    await logPipeline(projectId, {
      step: "pipeline",
      message: resume ? "Pipeline resumed" : "Pipeline started",
    });

    if (resume) {
      await reconcileScenes(projectId);
    }

    let project = await readProject(projectId);

    if (project.status === "completed") {
      await logPipeline(projectId, { step: "pipeline", message: "Already completed" });
      return;
    }

    if (!project.scenes.length) {
      await runScriptStep(projectId);
      project = await readProject(projectId);
    }

    if (hasIncompleteScenes(project)) {
      await generateAssets(projectId);
      project = await readProject(projectId);
    }

    if (!(await captionsExist(projectId))) {
      await buildCaptions(projectId);
    }

    if (!(await outputExists(projectId))) {
      await renderVideo(projectId);
    } else if (project.status !== "completed") {
      await updateProject(projectId, {
        status: "completed",
        videoUrl: `/videos/${projectId}.mp4`,
      });
    }

    await logPipeline(projectId, { step: "pipeline", message: "Pipeline completed" });
  } catch (error) {
    let project;
    try {
      project = await readProject(projectId);
    } catch {
      project = { status: "failed", failedStep: "unknown" };
    }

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
  } finally {
    activePipelines.delete(projectId);
  }
}

export async function runPipeline(projectId) {
  return executePipeline(projectId, { resume: false });
}

export async function resumePipeline(projectId) {
  return executePipeline(projectId, { resume: true });
}

import "server-only";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateSceneImage } from "@/lib/ai/image";
import { generateSceneSpeech } from "@/lib/ai/speech";
import { getAudioDurationFromFile } from "@/lib/audio/get-duration";
import { ASSET_BATCH_DELAY_MS, ASSET_BATCH_SIZE } from "@/lib/constants";
import { logPipeline } from "@/lib/logging/pipeline-logger";
import { reconcileScenes } from "@/lib/pipeline/reconcile-scenes";
import {
  getSceneDir,
  readProject,
  updateProject,
} from "@/lib/storage/project-store";
import { appendUsageCalls } from "@/lib/usage/usage-store";
import { buildUsageCallRecord } from "@/lib/usage/usage-utils";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function chunkArray(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

async function writeSceneMeta(sceneDir, meta) {
  await writeFile(path.join(sceneDir, "meta.json"), JSON.stringify(meta, null, 2), "utf8");
}

async function processSceneAsset({ projectId, sceneIndex, scene, aspectRatio }) {
  const sceneDir = getSceneDir(projectId, sceneIndex);
  await mkdir(sceneDir, { recursive: true });

  await updateProject(projectId, (p) => {
    p.scenes[sceneIndex].status = "processing";
    return p;
  });

  await logPipeline(projectId, {
    step: "assets_generating",
    message: `Generating image and audio for scene ${sceneIndex + 1}`,
    sceneIndex,
    meta: { pointLabel: scene.pointLabel },
  });

  const [imageResult, audioResult] = await Promise.all([
    generateSceneImage({
      imagePrompt: scene.imagePrompt,
      aspectRatio,
    }),
    generateSceneSpeech({ narration: scene.narration }),
  ]);

  await writeFile(path.join(sceneDir, "image.png"), imageResult.image.uint8Array);
  await updateProject(projectId, (p) => {
    p.scenes[sceneIndex].status = "image_done";
    return p;
  });

  await writeFile(path.join(sceneDir, "audio.mp3"), audioResult.audio.uint8Array);
  await updateProject(projectId, (p) => {
    p.scenes[sceneIndex].status = "audio_done";
    return p;
  });

  const durationSec = await getAudioDurationFromFile(path.join(sceneDir, "audio.mp3"));
  const meta = {
    narration: scene.narration,
    imagePrompt: scene.imagePrompt,
    sceneType: scene.sceneType,
    pointLabel: scene.pointLabel ?? null,
    pointIndex: scene.pointIndex ?? null,
    durationSec,
  };
  await writeSceneMeta(sceneDir, meta);

  const imageCall = buildUsageCallRecord({
    step: "image",
    model: imageResult.model,
    usage: imageResult.usage,
    sceneIndex,
    durationMs: imageResult.durationMs,
  });

  const speechCall = buildUsageCallRecord({
    step: "speech",
    model: audioResult.model,
    usage: audioResult.usage,
    sceneIndex,
    durationMs: audioResult.durationMs,
  });

  await updateProject(projectId, (p) => {
    p.scenes[sceneIndex].status = "done";
    p.scenes[sceneIndex].durationSec = durationSec;
    p.scenes[sceneIndex].usage = {
      image: {
        costUsd: imageCall.costUsd,
        inputTokens: imageCall.inputTokens,
        outputTokens: imageCall.outputTokens,
        totalTokens: imageCall.totalTokens,
      },
      speech: {
        costUsd: speechCall.costUsd,
        inputCharacters: speechCall.inputCharacters,
      },
    };
    return p;
  });

  await logPipeline(projectId, {
    step: "assets_generating",
    message: `Scene ${sceneIndex + 1} assets complete`,
    sceneIndex,
    meta: { durationSec },
  });

  return { sceneIndex, imageCall, speechCall };
}

async function processSceneBatch({ projectId, batch, aspectRatio, batchIndex, totalBatches }) {
  const indices = batch.map(({ index }) => index);
  const sceneRange = `${indices[0] + 1}-${indices[indices.length - 1] + 1}`;

  await logPipeline(projectId, {
    step: "assets_generating",
    message: `Batch ${batchIndex + 1}/${totalBatches} started (scenes ${sceneRange})`,
    batchIndex,
    meta: { sceneIndices: indices },
  });

  await updateProject(projectId, (p) => {
    for (const i of indices) {
      p.scenes[i].status = "pending";
    }
    return p;
  });

  const results = await Promise.allSettled(
    batch.map(({ index, scene }) =>
      processSceneAsset({ projectId, sceneIndex: index, scene, aspectRatio }),
    ),
  );

  const failures = results
    .map((result, i) => ({ result, index: batch[i].index }))
    .filter(({ result }) => result.status === "rejected");

  if (failures.length > 0) {
    const firstError = failures[0].result.reason;
    const message = firstError instanceof Error ? firstError.message : String(firstError);

    await updateProject(projectId, (p) => {
      for (const { index, result } of failures) {
        p.scenes[index].status = "failed";
        p.scenes[index].error =
          result.reason instanceof Error ? result.reason.message : String(result.reason);
      }
      p.status = "failed";
      p.error = message;
      p.failedStep = "assets_generating";
      return p;
    });

    await logPipeline(projectId, {
      level: "error",
      step: "assets_generating",
      message: `Batch ${batchIndex + 1} failed: ${message}`,
      batchIndex,
    });

    throw firstError instanceof Error ? firstError : new Error(message);
  }

  const usageInputs = [];
  for (const result of results) {
    if (result.status === "fulfilled") {
      const { imageCall, speechCall } = result.value;
      usageInputs.push(
        {
          step: imageCall.step,
          model: imageCall.model,
          usage: {
            inputTokens: imageCall.inputTokens,
            outputTokens: imageCall.outputTokens,
            totalTokens: imageCall.totalTokens,
            inputCharacters: imageCall.inputCharacters,
            imagesGenerated: imageCall.imagesGenerated,
          },
          sceneIndex: imageCall.sceneIndex,
          durationMs: imageCall.durationMs,
        },
        {
          step: speechCall.step,
          model: speechCall.model,
          usage: {
            inputTokens: speechCall.inputTokens,
            outputTokens: speechCall.outputTokens,
            totalTokens: speechCall.totalTokens,
            inputCharacters: speechCall.inputCharacters,
            imagesGenerated: speechCall.imagesGenerated,
          },
          sceneIndex: speechCall.sceneIndex,
          durationMs: speechCall.durationMs,
        },
      );
    }
  }

  await appendUsageCalls(projectId, usageInputs);

  await logPipeline(projectId, {
    step: "assets_generating",
    message: `Batch ${batchIndex + 1}/${totalBatches} complete`,
    batchIndex,
  });
}

export async function generateAssets(projectId) {
  await reconcileScenes(projectId);
  const project = await readProject(projectId);

  const pendingEntries = project.scenes
    .map((scene, index) => ({ index, scene }))
    .filter(({ scene }) => scene.status !== "done");

  if (pendingEntries.length === 0) {
    await updateProject(projectId, { status: "assets_ready" });
    await logPipeline(projectId, {
      step: "assets_ready",
      message: "All scene assets already complete",
    });
    return;
  }

  await updateProject(projectId, { status: "assets_generating", error: null, failedStep: null });

  await logPipeline(projectId, {
    step: "assets_generating",
    message: `Starting asset generation for ${pendingEntries.length} remaining scenes (${project.scenes.length} total)`,
    meta: { batchSize: ASSET_BATCH_SIZE, pending: pendingEntries.length },
  });

  const batches = chunkArray(pendingEntries, ASSET_BATCH_SIZE);

  for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
    await processSceneBatch({
      projectId,
      batch: batches[batchIndex],
      aspectRatio: project.aspectRatio,
      batchIndex,
      totalBatches: batches.length,
    });

    if (batchIndex < batches.length - 1) {
      await sleep(ASSET_BATCH_DELAY_MS);
    }
  }

  await updateProject(projectId, { status: "assets_ready" });

  await logPipeline(projectId, {
    step: "assets_ready",
    message: "All scene assets generated",
  });
}

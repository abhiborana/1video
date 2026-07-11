import "server-only";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateSceneImage } from "@/lib/ai/image";
import { generateSceneSpeech } from "@/lib/ai/speech";
import { getAudioDurationFromFile } from "@/lib/audio/get-duration";
import { ASSET_BATCH_DELAY_MS, ASSET_BATCH_SIZE } from "@/lib/constants";
import {
  getSceneDir,
  readProject,
  updateProject,
} from "@/lib/storage/project-store";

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

  const [imageResult, audioResult] = await Promise.all([
    generateSceneImage({
      imagePrompt: scene.imagePrompt,
      aspectRatio,
    }),
    generateSceneSpeech({ narration: scene.narration }),
  ]);

  await writeFile(path.join(sceneDir, "image.png"), imageResult.uint8Array);
  await updateProject(projectId, (p) => {
    p.scenes[sceneIndex].status = "image_done";
    return p;
  });

  await writeFile(path.join(sceneDir, "audio.mp3"), audioResult.uint8Array);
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

  await updateProject(projectId, (p) => {
    p.scenes[sceneIndex].status = "done";
    p.scenes[sceneIndex].durationSec = durationSec;
    return p;
  });
}

async function processSceneBatch({ projectId, batch, aspectRatio }) {
  const indices = batch.map(({ index }) => index);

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

    throw firstError instanceof Error ? firstError : new Error(message);
  }
}

export async function generateAssets(projectId) {
  const project = await readProject(projectId);

  await updateProject(projectId, { status: "assets_generating" });

  const sceneEntries = project.scenes.map((scene, index) => ({ index, scene }));
  const batches = chunkArray(sceneEntries, ASSET_BATCH_SIZE);

  for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
    await processSceneBatch({
      projectId,
      batch: batches[batchIndex],
      aspectRatio: project.aspectRatio,
    });

    if (batchIndex < batches.length - 1) {
      await sleep(ASSET_BATCH_DELAY_MS);
    }
  }

  await updateProject(projectId, { status: "assets_ready" });
}

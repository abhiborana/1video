import "server-only";

import { access, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getAudioDurationFromFile } from "@/lib/audio/get-duration";
import { logPipeline } from "@/lib/logging/pipeline-logger";
import {
  getSceneDir,
  ProjectCorruptError,
  readProject,
  updateProject,
  writeProject,
} from "@/lib/storage/project-store";

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function repairCorruptJson(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    // fall through
  }

  const updatedAtMatch = raw.match(/"updatedAt"\s*:\s*"([^"]+)"/);
  if (updatedAtMatch) {
    const endIdx = raw.indexOf(updatedAtMatch[0]) + updatedAtMatch[0].length;
    const candidate = `${raw.slice(0, endIdx).trimEnd()}\n}`;
    try {
      return JSON.parse(candidate);
    } catch {
      // fall through
    }
  }

  for (let i = raw.length; i > 100; i--) {
    const slice = raw.slice(0, i).trimEnd();
    if (!slice.endsWith("}")) continue;
    try {
      return JSON.parse(slice);
    } catch {
      // continue
    }
  }

  throw new Error("Unable to repair project.json");
}

export async function readProjectOrRepair(projectId) {
  try {
    return await readProject(projectId);
  } catch (error) {
    if (!(error instanceof ProjectCorruptError)) throw error;

    const { getProjectFilePath } = await import("@/lib/storage/project-store");
    const raw = await readFile(getProjectFilePath(projectId), "utf8");
    const repaired = repairCorruptJson(raw);
    repaired.id = projectId;
    await writeProject(repaired);

    await logPipeline(projectId, {
      level: "warn",
      step: "reconcile",
      message: "Repaired corrupt project.json",
    });

    return repaired;
  }
}

async function writeSceneMeta(sceneDir, meta) {
  await writeFile(path.join(sceneDir, "meta.json"), JSON.stringify(meta, null, 2), "utf8");
}

async function reconcileSceneFromDisk({ projectId, sceneIndex, scene }) {
  const sceneDir = getSceneDir(projectId, sceneIndex);
  const hasImage = await fileExists(path.join(sceneDir, "image.png"));
  const hasAudio = await fileExists(path.join(sceneDir, "audio.mp3"));
  const metaPath = path.join(sceneDir, "meta.json");
  const hasMeta = await fileExists(metaPath);

  if (hasImage && hasAudio) {
    let durationSec = scene.durationSec;
    let meta = null;

    if (hasMeta) {
      meta = JSON.parse(await readFile(metaPath, "utf8"));
      durationSec = meta.durationSec ?? durationSec;
    } else {
      durationSec = await getAudioDurationFromFile(path.join(sceneDir, "audio.mp3"));
      meta = {
        narration: scene.narration,
        imagePrompt: scene.imagePrompt,
        sceneType: scene.sceneType,
        pointLabel: scene.pointLabel ?? null,
        pointIndex: scene.pointIndex ?? null,
        durationSec,
      };
      await writeSceneMeta(sceneDir, meta);
    }

    return {
      ...scene,
      status: "done",
      durationSec,
      error: null,
    };
  }

  if (hasImage && !hasAudio) {
    return { ...scene, status: "image_done", durationSec: null, error: null };
  }

  if (!hasImage && hasAudio) {
    return { ...scene, status: "audio_done", durationSec: null, error: null };
  }

  return { ...scene, status: "pending", durationSec: null, error: null };
}

async function discoverSceneIndices(projectId) {
  const scenesRoot = path.join(
    process.cwd(),
    "data",
    "projects",
    projectId,
    "scenes",
  );

  if (!(await fileExists(scenesRoot))) return [];

  const entries = await readdir(scenesRoot, { withFileTypes: true });
  return entries
    .filter((e) => e.isDirectory() && /^\d+$/.test(e.name))
    .map((e) => Number(e.name))
    .sort((a, b) => a - b);
}

export async function reconcileScenes(projectId) {
  const project = await readProjectOrRepair(projectId);
  const discovered = await discoverSceneIndices(projectId);
  const sceneCount = Math.max(project.scenes.length, discovered.length ? discovered.at(-1) + 1 : 0);

  if (sceneCount === 0) {
    return project;
  }

  const scenes = [];
  for (let i = 0; i < sceneCount; i++) {
    const existing = project.scenes[i] ?? {
      narration: "",
      imagePrompt: "",
      sceneType: "content",
      status: "pending",
      durationSec: null,
      error: null,
    };
    scenes.push(await reconcileSceneFromDisk({ projectId, sceneIndex: i, scene: existing }));
  }

  const doneCount = scenes.filter((s) => s.status === "done").length;
  const allDone = doneCount === scenes.length && scenes.length > 0;

  let status = project.status;
  if (project.status === "failed" || project.status === "assets_generating") {
    if (allDone) {
      status = "assets_ready";
    } else if (doneCount > 0 || scenes.some((s) => s.status !== "pending")) {
      status = "assets_generating";
    }
  }

  const updated = await updateProject(projectId, {
    scenes,
    status,
    error: allDone ? null : project.error,
    failedStep: allDone ? null : project.failedStep,
  });

  await logPipeline(projectId, {
    step: "reconcile",
    message: `Reconciled ${doneCount}/${scenes.length} scenes from disk`,
    meta: { doneCount, sceneCount: scenes.length, status },
  });

  return updated;
}

export function hasIncompleteScenes(project) {
  return project.scenes.some((s) => s.status !== "done");
}

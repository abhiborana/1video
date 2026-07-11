import "server-only";

import { writeFile, access } from "node:fs/promises";
import { FPS } from "@/lib/constants";
import { logPipeline } from "@/lib/logging/pipeline-logger";
import { getCaptionsPath, getSceneDir, readProject } from "@/lib/storage/project-store";

function splitWords(text) {
  return text.trim().split(/\s+/).filter(Boolean);
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function buildCaptions(projectId, { force = false } = {}) {
  if (!force && (await fileExists(getCaptionsPath(projectId)))) {
    await logPipeline(projectId, {
      step: "captions",
      message: "Captions already exist, skipping",
    });
    return readCaptions(projectId);
  }

  await logPipeline(projectId, { step: "captions", message: "Building captions" });

  const project = await readProject(projectId);
  const captions = [];
  let offsetMs = 0;

  for (let i = 0; i < project.scenes.length; i++) {
    const scene = project.scenes[i];
    const durationMs = Math.round((scene.durationSec ?? 5) * 1000);
    const words = splitWords(scene.narration);

    if (words.length === 0) {
      offsetMs += durationMs;
      continue;
    }

    const msPerWord = durationMs / words.length;

    for (let w = 0; w < words.length; w++) {
      const startMs = Math.round(offsetMs + w * msPerWord);
      const endMs = Math.round(offsetMs + (w + 1) * msPerWord);

      captions.push({
        text: w === 0 ? words[w] : ` ${words[w]}`,
        startMs,
        endMs,
        timestampMs: startMs,
        confidence: 1,
      });
    }

    offsetMs += durationMs;
  }

  await writeFile(getCaptionsPath(projectId), JSON.stringify(captions, null, 2), "utf8");

  await logPipeline(projectId, {
    step: "captions",
    message: `Captions built (${captions.length} tokens, ${project.scenes.length} scenes)`,
    meta: { captionCount: captions.length, sceneCount: project.scenes.length },
  });

  return captions;
}

export function buildRenderScenes(project) {
  return project.scenes.map((scene, index) => ({
    index,
    imageSrc: `projects/${project.id}/scenes/${index}/image.png`,
    audioSrc: `projects/${project.id}/scenes/${index}/audio.mp3`,
    durationInFrames: Math.max(1, Math.ceil((scene.durationSec ?? 5) * FPS)),
    zoomIn: index % 2 === 0,
    narration: scene.narration,
  }));
}

export async function readCaptions(projectId) {
  const { readFile } = await import("node:fs/promises");
  const raw = await readFile(getCaptionsPath(projectId), "utf8");
  return JSON.parse(raw);
}

export async function preparePublicAssets(projectId) {
  const { cp, mkdir } = await import("node:fs/promises");
  const { getPublicProjectDir } = await import("@/lib/storage/project-store");

  const dest = getPublicProjectDir(projectId);
  await mkdir(dest, { recursive: true });

  const project = await readProject(projectId);

  for (let i = 0; i < project.scenes.length; i++) {
    const srcDir = getSceneDir(projectId, i);
    const destDir = `${dest}/scenes/${i}`;
    await mkdir(destDir, { recursive: true });
    await cp(`${srcDir}/image.png`, `${destDir}/image.png`);
    await cp(`${srcDir}/audio.mp3`, `${destDir}/audio.mp3`);
  }
}

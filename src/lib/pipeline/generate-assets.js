import "server-only";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateSceneImage } from "@/lib/ai/image";
import { generateSceneSpeech } from "@/lib/ai/speech";
import { getAudioDurationFromFile } from "@/lib/audio/get-duration";
import {
  getSceneDir,
  readProject,
  updateProject,
} from "@/lib/storage/project-store";

async function writeSceneMeta(sceneDir, meta) {
  await writeFile(path.join(sceneDir, "meta.json"), JSON.stringify(meta, null, 2), "utf8");
}

export async function generateAssets(projectId) {
  const project = await readProject(projectId);

  await updateProject(projectId, { status: "assets_generating" });

  for (let i = 0; i < project.scenes.length; i++) {
    const scene = project.scenes[i];
    const sceneDir = getSceneDir(projectId, i);
    await mkdir(sceneDir, { recursive: true });

    await updateProject(projectId, (p) => {
      p.scenes[i].status = "pending";
      return p;
    });

    try {
      const image = await generateSceneImage({
        imagePrompt: scene.imagePrompt,
        aspectRatio: project.aspectRatio,
      });

      await writeFile(path.join(sceneDir, "image.png"), image.uint8Array);
      await updateProject(projectId, (p) => {
        p.scenes[i].status = "image_done";
        return p;
      });

      const audio = await generateSceneSpeech({ narration: scene.narration });
      await writeFile(path.join(sceneDir, "audio.mp3"), audio.uint8Array);
      await updateProject(projectId, (p) => {
        p.scenes[i].status = "audio_done";
        return p;
      });

      const durationSec = await getAudioDurationFromFile(path.join(sceneDir, "audio.mp3"));
      const meta = {
        narration: scene.narration,
        imagePrompt: scene.imagePrompt,
        sceneType: scene.sceneType,
        durationSec,
      };
      await writeSceneMeta(sceneDir, meta);

      await updateProject(projectId, (p) => {
        p.scenes[i].status = "done";
        p.scenes[i].durationSec = durationSec;
        return p;
      });
    } catch (error) {
      await updateProject(projectId, (p) => {
        p.scenes[i].status = "failed";
        p.scenes[i].error = error instanceof Error ? error.message : String(error);
        p.status = "failed";
        p.error = error instanceof Error ? error.message : String(error);
        p.failedStep = "assets_generating";
        return p;
      });
      throw error;
    }
  }

  await updateProject(projectId, { status: "assets_ready" });
}

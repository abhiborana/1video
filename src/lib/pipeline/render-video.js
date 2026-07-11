import "server-only";

import { ASPECT_RATIOS, DEFAULT_SUBTITLE_FONT, FPS } from "@/lib/constants";
import { logPipeline } from "@/lib/logging/pipeline-logger";
import {
  buildRenderScenes,
  preparePublicAssets,
  readCaptions,
} from "@/lib/pipeline/build-captions";
import {
  getOutputPath,
  getPublicVideoPath,
  readProject,
  updateProject,
} from "@/lib/storage/project-store";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { cp, mkdir } from "node:fs/promises";
import path from "node:path";

const COMPOSITION_ID = "FacelessVideo";

export async function renderVideo(projectId) {
  await updateProject(projectId, { status: "rendering", renderProgress: 0 });

  await logPipeline(projectId, { step: "rendering", message: "Starting video render" });

  const project = await readProject(projectId);
  await preparePublicAssets(projectId);

  const captions = await readCaptions(projectId);
  const scenes = buildRenderScenes(project);
  const aspect = ASPECT_RATIOS[project.aspectRatio];

  const inputProps = {
    scenes,
    captions,
    showWatermark: project.showWatermark,
    showSubtitles: project.showSubtitles !== false,
    subtitleFont: project.subtitleFont ?? DEFAULT_SUBTITLE_FONT,
    aspectRatio: project.aspectRatio,
    width: aspect.width,
    height: aspect.height,
    fps: FPS,
  };

  const entryPoint = path.join(process.cwd(), "src", "remotion", "index.js");
  const bundleStartedAt = performance.now();
  const serveUrl = await bundle({ entryPoint });

  await logPipeline(projectId, {
    step: "rendering",
    message: "Remotion bundle complete",
    meta: { durationMs: Math.round(performance.now() - bundleStartedAt) },
  });

  const composition = await selectComposition({
    serveUrl,
    id: COMPOSITION_ID,
    inputProps,
  });

  const outputPath = getOutputPath(projectId);
  await mkdir(path.dirname(outputPath), { recursive: true });

  const renderStartedAt = performance.now();
  let lastPersistedAt = 0;
  let lastPersistedProgress = 0;

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outputPath,
    inputProps,
    onProgress: ({ progress }) => {
      const now = performance.now();
      // Throttle writes: persist at most ~every 1s or on a >=2% jump.
      if (now - lastPersistedAt < 1000 && progress - lastPersistedProgress < 0.02) {
        return;
      }
      lastPersistedAt = now;
      lastPersistedProgress = progress;
      updateProject(projectId, { renderProgress: progress }).catch(() => {});
    },
  });

  await updateProject(projectId, { renderProgress: 1 });

  await logPipeline(projectId, {
    step: "rendering",
    message: "Remotion render complete",
    meta: { durationMs: Math.round(performance.now() - renderStartedAt) },
  });

  const publicPath = getPublicVideoPath(projectId);
  await mkdir(path.dirname(publicPath), { recursive: true });
  await cp(outputPath, publicPath);

  await updateProject(projectId, {
    status: "completed",
    videoUrl: `/videos/${projectId}.mp4`,
  });

  await logPipeline(projectId, {
    step: "completed",
    message: "Video saved",
    meta: { outputPath: publicPath },
  });

  return publicPath;
}

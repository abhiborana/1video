import "server-only";

import { ASPECT_RATIOS, FPS } from "@/lib/constants";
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
  await updateProject(projectId, { status: "rendering" });

  const project = await readProject(projectId);
  await preparePublicAssets(projectId);

  const captions = await readCaptions(projectId);
  const scenes = buildRenderScenes(project);
  const aspect = ASPECT_RATIOS[project.aspectRatio];

  const inputProps = {
    scenes,
    captions,
    showWatermark: project.showWatermark,
    aspectRatio: project.aspectRatio,
    width: aspect.width,
    height: aspect.height,
    fps: FPS,
  };

  const entryPoint = path.join(process.cwd(), "src", "remotion", "index.js");
  const serveUrl = await bundle({ entryPoint });

  const composition = await selectComposition({
    serveUrl,
    id: COMPOSITION_ID,
    inputProps,
  });

  const outputPath = getOutputPath(projectId);
  await mkdir(path.dirname(outputPath), { recursive: true });

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outputPath,
    inputProps,
  });

  const publicPath = getPublicVideoPath(projectId);
  await mkdir(path.dirname(publicPath), { recursive: true });
  await cp(outputPath, publicPath);

  await updateProject(projectId, {
    status: "completed",
    videoUrl: `/videos/${projectId}.mp4`,
  });

  return publicPath;
}

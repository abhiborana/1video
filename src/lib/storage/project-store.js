import "server-only";

import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { createEmptyUsageSummary, DEFAULT_SUBTITLE_FONT } from "@/lib/constants";

const DATA_ROOT = path.join(process.cwd(), "data", "projects");

function getProjectDir(projectId) {
  return path.join(DATA_ROOT, projectId);
}

function getProjectFilePath(projectId) {
  return path.join(getProjectDir(projectId), "project.json");
}

export function getUsagePath(projectId) {
  return path.join(getProjectDir(projectId), "usage.json");
}

export function getLogPath(projectId) {
  return path.join(getProjectDir(projectId), "pipeline.log.jsonl");
}

export function getSceneDir(projectId, sceneIndex) {
  return path.join(getProjectDir(projectId), "scenes", String(sceneIndex));
}

export function getCaptionsPath(projectId) {
  return path.join(getProjectDir(projectId), "captions.json");
}

export function getOutputPath(projectId) {
  return path.join(getProjectDir(projectId), "output.mp4");
}

export function getPublicVideoPath(projectId) {
  return path.join(process.cwd(), "public", "videos", `${projectId}.mp4`);
}

export function getPublicProjectDir(projectId) {
  return path.join(process.cwd(), "public", "projects", projectId);
}

async function ensureDir(dirPath) {
  await mkdir(dirPath, { recursive: true });
}

export async function readProject(projectId) {
  const raw = await readFile(getProjectFilePath(projectId), "utf8");
  return JSON.parse(raw);
}

export async function writeProject(project) {
  await ensureDir(getProjectDir(project.id));
  await writeFile(getProjectFilePath(project.id), JSON.stringify(project, null, 2), "utf8");
}

export async function updateProject(projectId, updater) {
  const current = await readProject(projectId);
  const next =
    typeof updater === "function" ? updater(structuredClone(current)) : { ...current, ...updater };
  next.updatedAt = new Date().toISOString();
  await writeProject(next);
  return next;
}

export async function createProject({
  prompt,
  aspectRatio,
  showWatermark = true,
  showSubtitles = true,
  subtitleFont = DEFAULT_SUBTITLE_FONT,
}) {
  const id = nanoid(12);
  const now = new Date().toISOString();
  const project = {
    id,
    prompt,
    aspectRatio,
    showWatermark,
    showSubtitles,
    subtitleFont,
    status: "created",
    error: null,
    failedStep: null,
    scenes: [],
    videoUrl: null,
    usageSummary: createEmptyUsageSummary(),
    createdAt: now,
    updatedAt: now,
  };

  await ensureDir(getProjectDir(id));
  await writeProject(project);

  const { initUsage } = await import("@/lib/usage/usage-store");
  await initUsage(id);

  return project;
}

export async function listProjects() {
  await ensureDir(DATA_ROOT);
  const entries = await readdir(DATA_ROOT, { withFileTypes: true });
  const projects = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try {
      const project = await readProject(entry.name);
      projects.push({
        id: project.id,
        prompt: project.prompt,
        aspectRatio: project.aspectRatio,
        status: project.status,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        videoUrl: project.videoUrl,
      });
    } catch {
      // skip invalid entries
    }
  }

  return projects.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function setProjectFailed(projectId, error, failedStep) {
  return updateProject(projectId, (project) => ({
    ...project,
    status: "failed",
    error: error instanceof Error ? error.message : String(error),
    failedStep,
  }));
}

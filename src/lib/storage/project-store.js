import "server-only";

import { access, mkdir, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { createEmptyUsageSummary, DEFAULT_SUBTITLE_FONT } from "@/lib/constants";
import { toProjectSummary } from "@/lib/project-progress";

const DATA_ROOT = path.join(process.cwd(), "data", "projects");

/** Per-project write lock to prevent concurrent read-modify-write races. */
const projectLocks = new Map();

export class ProjectCorruptError extends Error {
  constructor(projectId, cause) {
    super(`Project ${projectId} has corrupt project.json`);
    this.name = "ProjectCorruptError";
    this.projectId = projectId;
    this.cause = cause;
  }
}

function getProjectDir(projectId) {
  return path.join(DATA_ROOT, projectId);
}

function getProjectFilePath(projectId) {
  return path.join(getProjectDir(projectId), "project.json");
}

async function withProjectLock(projectId, fn) {
  const prev = projectLocks.get(projectId) ?? Promise.resolve();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  projectLocks.set(projectId, prev.then(() => gate));

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (projectLocks.get(projectId) === gate) {
      projectLocks.delete(projectId);
    }
  }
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

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Atomic-ish write. On Windows, rename() over an open file (e.g. during API
 * polling) throws EPERM — retry with backoff, then fall back to direct write.
 * The per-project mutex already prevents concurrent writers.
 */
async function atomicWriteFile(filePath, payload) {
  const tempPath = `${filePath}.tmp`;
  await writeFile(tempPath, payload, "utf8");

  const retriable = new Set(["EPERM", "EBUSY", "EACCES", "ENOENT"]);
  const maxAttempts = 6;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      await rename(tempPath, filePath);
      return;
    } catch (error) {
      const code = error && typeof error === "object" ? error.code : null;
      if (!retriable.has(code) || attempt === maxAttempts - 1) {
        break;
      }
      await sleep(40 * (attempt + 1));
    }
  }

  // Fallback: direct write (safe under per-project mutex).
  await writeFile(filePath, payload, "utf8");
  try {
    await unlink(tempPath);
  } catch {
    // ignore
  }
}

export async function readProject(projectId) {
  try {
    const raw = await readFile(getProjectFilePath(projectId), "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ProjectCorruptError(projectId, error);
    }
    throw error;
  }
}

export async function writeProject(project) {
  await ensureDir(getProjectDir(project.id));
  const filePath = getProjectFilePath(project.id);
  const payload = JSON.stringify(project, null, 2);
  await atomicWriteFile(filePath, payload);
}

export async function updateProject(projectId, updater) {
  return withProjectLock(projectId, async () => {
    const current = await readProject(projectId);
    const next =
      typeof updater === "function"
        ? updater(structuredClone(current))
        : { ...current, ...updater };
    next.updatedAt = new Date().toISOString();
    await writeProject(next);
    return next;
  });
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

export async function projectExists(projectId) {
  return fileExists(getProjectFilePath(projectId));
}

export async function listProjects({ pipelineActiveIds = new Set() } = {}) {
  await ensureDir(DATA_ROOT);
  const entries = await readdir(DATA_ROOT, { withFileTypes: true });
  const projects = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try {
      const project = await readProject(entry.name);
      projects.push(
        toProjectSummary(project, {
          pipelineActive: pipelineActiveIds.has(entry.name),
        }),
      );
    } catch (error) {
      if (error instanceof ProjectCorruptError) {
        projects.push({
          id: entry.name,
          prompt: "(corrupt project — resume to repair)",
          aspectRatio: "16:9",
          status: "failed",
          createdAt: null,
          updatedAt: null,
          videoUrl: null,
          error: "project.json is corrupt",
          failedStep: "assets_generating",
          sceneCount: 0,
          scenesDone: 0,
          progressPercent: 0,
          costUsd: 0,
          isResumable: !pipelineActiveIds.has(entry.name),
          pipelineActive: pipelineActiveIds.has(entry.name),
        });
      }
    }
  }

  return projects.sort((a, b) => {
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bTime - aTime;
  });
}

export async function setProjectFailed(projectId, error, failedStep) {
  return updateProject(projectId, (project) => ({
    ...project,
    status: "failed",
    error: error instanceof Error ? error.message : String(error),
    failedStep,
  }));
}

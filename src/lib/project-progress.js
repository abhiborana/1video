export const STATUS_LABELS = {
  created: "Starting…",
  script_generating: "Writing script",
  script_ready: "Script ready",
  assets_generating: "Generating images & audio",
  assets_ready: "Assets ready",
  rendering: "Rendering video",
  completed: "Complete",
  failed: "Failed",
};

const STATUS_ORDER = [
  "created",
  "script_generating",
  "script_ready",
  "assets_generating",
  "assets_ready",
  "rendering",
  "completed",
];

export function getScenesDone(project) {
  return project.scenes?.filter((s) => s.status === "done").length ?? 0;
}

export function getSceneCount(project) {
  return project.scenes?.length ?? 0;
}

export function getProgressValue(project) {
  if (!project) return 0;

  const idx = STATUS_ORDER.indexOf(project.status);
  if (idx === -1) return project.status === "failed" ? 0 : 0;

  const stepSize = 100 / (STATUS_ORDER.length - 1);
  let base = idx * stepSize;

  if (project.status === "assets_generating" && project.scenes?.length) {
    const done = getScenesDone(project);
    const sceneProgress = (done / project.scenes.length) * stepSize;
    base = 3 * stepSize + sceneProgress;
  }

  if (project.status === "rendering" && typeof project.renderProgress === "number") {
    base = 5 * stepSize + project.renderProgress * stepSize;
  }

  return Math.min(100, Math.round(base));
}

export function isProjectInProgress(project) {
  return project && !["completed", "failed"].includes(project.status);
}

/**
 * A project is "stalled" when it is in a non-terminal status but no pipeline is
 * actively working on it (e.g. the server restarted or the render process died).
 * A short grace period avoids false positives right after a resume is kicked off.
 */
const STALL_THRESHOLD_MS = 45_000;

export function isStalled(project, { pipelineActive = false } = {}) {
  if (!project || pipelineActive) return false;
  if (!isProjectInProgress(project)) return false;
  if (!project.updatedAt) return true;
  return Date.now() - new Date(project.updatedAt).getTime() > STALL_THRESHOLD_MS;
}

export function isResumable(project, { pipelineActive = false } = {}) {
  if (!project || pipelineActive) return false;
  if (project.status === "completed") return false;
  return true;
}

export function toProjectSummary(project, { pipelineActive = false } = {}) {
  const sceneCount = getSceneCount(project);
  const scenesDone = getScenesDone(project);

  return {
    id: project.id,
    prompt: project.prompt,
    aspectRatio: project.aspectRatio,
    status: project.status,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    videoUrl: project.videoUrl,
    error: project.error ?? null,
    failedStep: project.failedStep ?? null,
    sceneCount,
    scenesDone,
    progressPercent: getProgressValue(project),
    costUsd: project.usageSummary?.costUsd ?? 0,
    isResumable: isResumable(project, { pipelineActive }),
    stalled: isStalled(project, { pipelineActive }),
    pipelineActive,
  };
}

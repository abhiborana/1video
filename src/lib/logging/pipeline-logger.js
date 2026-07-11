import "server-only";

import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { getLogPath } from "@/lib/storage/project-store";

export async function logPipeline(projectId, { level = "info", step, message, sceneIndex, batchIndex, meta }) {
  const entry = {
    at: new Date().toISOString(),
    level,
    step,
    message,
    ...(sceneIndex != null && { sceneIndex }),
    ...(batchIndex != null && { batchIndex }),
    ...(meta && { meta }),
  };

  const prefix = `[1video][${projectId}][${step}]`;
  const line = `${prefix} ${message}`;

  if (level === "error") {
    console.error(line, meta ?? "");
  } else if (level === "warn") {
    console.warn(line, meta ?? "");
  } else {
    console.log(line, meta ?? "");
  }

  const logPath = getLogPath(projectId);
  await mkdir(path.dirname(logPath), { recursive: true });
  await appendFile(logPath, `${JSON.stringify(entry)}\n`, "utf8");
}

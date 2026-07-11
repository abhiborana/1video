import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { createEmptyUsageSummary } from "@/lib/constants";
import { buildUsageCallRecord, rollupTotals } from "@/lib/usage/usage-utils";
import {
  getUsagePath,
  updateProject,
} from "@/lib/storage/project-store";

async function readUsageFile(projectId) {
  try {
    const raw = await readFile(getUsagePath(projectId), "utf8");
    return JSON.parse(raw);
  } catch {
    return { calls: [], totals: createEmptyUsageSummary() };
  }
}

async function writeUsageFile(projectId, usage) {
  await mkdir(path.dirname(getUsagePath(projectId)), { recursive: true });
  await writeFile(getUsagePath(projectId), JSON.stringify(usage, null, 2), "utf8");
}

export async function initUsage(projectId) {
  const usage = { calls: [], totals: createEmptyUsageSummary() };
  await writeUsageFile(projectId, usage);
}

export async function appendUsageCalls(projectId, callInputs) {
  const usage = await readUsageFile(projectId);

  for (const input of callInputs) {
    const record = {
      id: `call_${nanoid(10)}`,
      ...buildUsageCallRecord(input),
    };
    usage.calls.push(record);
  }

  usage.totals = rollupTotals(usage.calls);
  await writeUsageFile(projectId, usage);

  await updateProject(projectId, { usageSummary: usage.totals });
  return usage;
}

export async function appendUsageCall(projectId, callInput) {
  return appendUsageCalls(projectId, [callInput]);
}

export async function getUsage(projectId) {
  return readUsageFile(projectId);
}

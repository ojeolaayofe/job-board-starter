import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findJob } from "./jobs.js";

const DEFAULT_SAVED_PATH = fileURLToPath(new URL("../data/saved-jobs.json", import.meta.url));

export async function loadSavedIds(filePath = DEFAULT_SAVED_PATH) {
  const target = resolve(filePath);
  try {
    const raw = await readFile(target, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.savedIds) ? parsed.savedIds : [];
  } catch (err) {
    if (err && err.code === "ENOENT") return [];
    throw err;
  }
}

export async function saveSavedIds(savedIds, filePath = DEFAULT_SAVED_PATH) {
  const target = resolve(filePath);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, JSON.stringify({ savedIds }, null, 2) + "\n", "utf8");
}

export function resolveSavedJobs(jobs, savedIds) {
  return savedIds.map((id) => findJob(jobs, id)).filter(Boolean);
}

export async function addSavedJob(jobs, jobId, filePath = DEFAULT_SAVED_PATH) {
  const job = findJob(jobs, jobId);
  if (!job) {
    const error = new Error(`Unknown job id: ${jobId}`);
    error.code = "UNKNOWN_JOB";
    throw error;
  }

  const current = await loadSavedIds(filePath);
  const next = current.includes(jobId) ? current : [...current, jobId];
  await saveSavedIds(next, filePath);
  return resolveSavedJobs(jobs, next);
}

export async function removeSavedJob(jobs, jobId, filePath = DEFAULT_SAVED_PATH) {
  const current = await loadSavedIds(filePath);
  const next = current.filter((id) => id !== jobId);
  await saveSavedIds(next, filePath);
  return resolveSavedJobs(jobs, next);
}
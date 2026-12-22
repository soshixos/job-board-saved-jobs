// Saved jobs: pure list helpers plus JSON-file persistence.
//
// Saved jobs are stored as an array of job ids, in the order they were saved.
// Keeping the helpers pure makes them easy to test; the file functions below
// are the only part that touches disk.
import { readFile, writeFile } from "node:fs/promises";

/** Add a job id, keeping one copy only. Saving twice is a no-op. */
export function addSavedId(savedIds, jobId) {
  if (savedIds.includes(jobId)) return [...savedIds];
  return [...savedIds, jobId];
}

/** Remove a job id. Removing an id that is not saved changes nothing. */
export function removeSavedId(savedIds, jobId) {
  return savedIds.filter((id) => id !== jobId);
}

/** Full job objects for the saved ids, in saved order. Unknown ids are dropped. */
export function savedJobs(jobs, savedIds) {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  return savedIds.filter((id) => byId.has(id)).map((id) => byId.get(id));
}

/** Read the saved ids from a JSON file. A missing or empty file means none saved. */
export async function loadSavedIds(path) {
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id) => typeof id === "string");
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

/** Write the saved ids to a JSON file. */
export async function storeSavedIds(path, savedIds) {
  await writeFile(path, `${JSON.stringify(savedIds, null, 2)}\n`, "utf8");
}

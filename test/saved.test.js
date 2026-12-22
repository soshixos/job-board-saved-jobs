import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addSavedId, removeSavedId, savedJobs, loadSavedIds, storeSavedIds } from "../lib/saved.js";
import { loadJobs } from "../lib/jobs.js";

test("saving the same job twice keeps one copy, in saved order", () => {
  const saved = addSavedId(addSavedId(addSavedId([], "j2"), "j5"), "j2");
  assert.deepEqual(saved, ["j2", "j5"]);
});

test("removing a job drops only that id", () => {
  assert.deepEqual(removeSavedId(["j2", "j5"], "j2"), ["j5"]);
  assert.deepEqual(removeSavedId(["j2", "j5"], "j9"), ["j2", "j5"]);
});

test("savedJobs returns full jobs in saved order and drops unknown ids", async () => {
  const jobs = await loadJobs();
  assert.deepEqual(savedJobs(jobs, ["j5", "j2", "nope"]).map((j) => j.id), ["j5", "j2"]);
  assert.deepEqual(savedJobs(jobs, []), []);
});

test("saved ids survive a round-trip through the JSON file", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "saved-jobs-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "saved.json");
  assert.deepEqual(await loadSavedIds(path), []);
  await storeSavedIds(path, ["j2", "j5"]);
  assert.deepEqual(await loadSavedIds(path), ["j2", "j5"]);
});

test("saved API: save, list, remove, and clear errors", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "saved-api-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  process.env.SAVED_FILE = join(dir, "saved.json");
  const { createApp } = await import("../server.js");
  const server = createApp();
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://localhost:${server.address().port}`;

  const call = async (url, options) => {
    const res = await fetch(`${base}${url}`, options);
    return { status: res.status, body: await res.json() };
  };
  const json = (body) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  assert.deepEqual(await call("/api/saved"), { status: 200, body: [] });

  // Save one job, then save it again: still one copy.
  let saved = await call("/api/saved", json({ jobId: "j2" }));
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.map((j) => j.id), ["j2"]);
  saved = await call("/api/saved", json({ jobId: "j2" }));
  assert.deepEqual(saved.body.map((j) => j.id), ["j2"]);

  // Unknown jobId and bad input are clear errors, not crashes.
  assert.deepEqual(await call("/api/saved", json({ jobId: "nope" })), {
    status: 404,
    body: { error: 'Unknown jobId: "nope"' },
  });
  assert.equal((await call("/api/saved", json({}))).status, 400);
  assert.equal((await call("/api/saved", json({ jobId: "   " }))).status, 400);
  const badJson = await fetch(`${base}/api/saved`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{not json",
  });
  assert.equal(badJson.status, 400);

  // List shows the saved job; removing it empties the list again.
  assert.deepEqual((await call("/api/saved")).body.map((j) => j.id), ["j2"]);
  const removed = await call("/api/saved/j2", { method: "DELETE" });
  assert.deepEqual(removed, { status: 200, body: [] });
  assert.equal((await call("/api/saved/j2", { method: "DELETE" })).status, 404);

  // Saved jobs persist: a fresh server on the same file still lists them.
  await call("/api/saved", json({ jobId: "j3" }));
  const fresh = createApp();
  await new Promise((resolve) => fresh.listen(0, resolve));
  t.after(() => new Promise((resolve) => fresh.close(resolve)));
  const freshRes = await fetch(`http://localhost:${fresh.address().port}/api/saved`);
  assert.deepEqual((await freshRes.json()).map((j) => j.id), ["j3"]);
});

test("the page serves the saved-jobs section and script", async (t) => {
  // Runs after the API test above, so the server module is already loaded
  // with its temp saved file; this test only reads the page and the script.
  const { createApp } = await import("../server.js");
  const server = createApp();
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://localhost:${server.address().port}`;

  const page = await (await fetch(`${base}/`)).text();
  assert.match(page, /<h2>Saved jobs<\/h2>/);
  assert.match(page, /id="saved"/);
  assert.match(page, /id="saved-empty"/);

  const script = await (await fetch(`${base}/app.js`)).text();
  assert.match(script, /\/api\/saved/);
  assert.match(script, /Saved ✓/);
});

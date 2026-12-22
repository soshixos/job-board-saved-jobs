// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL, fileURLToPath } from "node:url";
import { loadJobs, searchJobs, findJob } from "./lib/jobs.js";
import { addSavedId, removeSavedId, savedJobs, loadSavedIds, storeSavedIds } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);
// The saved ids live in a JSON file next to the server, so saved jobs survive
// a reload and a restart without a database. Tests point it at a temp file
// with SAVED_FILE.
const SAVED_PATH = process.env.SAVED_FILE ?? fileURLToPath(new URL("./saved.json", import.meta.url));

/** The saved jobs as full job objects, in saved order. */
async function getSavedJobs() {
  const jobs = await loadJobs();
  return savedJobs(jobs, await loadSavedIds(SAVED_PATH));
}

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text.trim()) return {};
  return JSON.parse(text);
}

export function createApp() {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && url.pathname === "/api/saved") {
        return sendJson(res, 200, await getSavedJobs());
      }
      if (req.method === "POST" && url.pathname === "/api/saved") {
        let body;
        try {
          body = await readJsonBody(req);
        } catch {
          return sendJson(res, 400, { error: "Request body must be valid JSON" });
        }
        const jobId = body?.jobId;
        if (typeof jobId !== "string" || !jobId.trim()) {
          return sendJson(res, 400, { error: "jobId is required" });
        }
        const jobs = await loadJobs();
        if (!findJob(jobs, jobId)) {
          return sendJson(res, 404, { error: `Unknown jobId: "${jobId}"` });
        }
        const savedIds = addSavedId(await loadSavedIds(SAVED_PATH), jobId);
        await storeSavedIds(SAVED_PATH, savedIds);
        return sendJson(res, 200, await getSavedJobs());
      }
      if (req.method === "DELETE" && url.pathname.startsWith("/api/saved/")) {
        const jobId = decodeURIComponent(url.pathname.slice("/api/saved/".length));
        const savedIds = await loadSavedIds(SAVED_PATH);
        if (!savedIds.includes(jobId)) {
          return sendJson(res, 404, { error: `Job "${jobId}" is not in your saved jobs` });
        }
        const next = removeSavedId(savedIds, jobId);
        await storeSavedIds(SAVED_PATH, next);
        return sendJson(res, 200, await getSavedJobs());
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}

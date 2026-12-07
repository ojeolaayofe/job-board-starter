// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { loadJobs, searchJobs } from "./lib/jobs.js";
import {
  addSavedJob,
  loadSavedIds,
  removeSavedJob,
  resolveSavedJobs
} from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);
const MAX_BODY_BYTES = 64 * 1024;

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
      const err = new Error("Request body too large");
      err.statusCode = 413;
      throw err;
    }
  }
  if (!raw.trim()) {
    const err = new Error("Request body is required");
    err.statusCode = 400;
    throw err;
  }
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error("Invalid JSON body");
    err.statusCode = 400;
    throw err;
  }
}

export function createApp(options = {}) {
  const savedFilePath = options.savedFilePath;

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const pathname = url.pathname;

      if (req.method === "GET" && pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }

      if (req.method === "GET" && pathname === "/api/saved") {
        const [jobs, savedIds] = await Promise.all([
          loadJobs(),
          loadSavedIds(savedFilePath)
        ]);
        return sendJson(res, 200, { saved: resolveSavedJobs(jobs, savedIds) });
      }

      if (req.method === "POST" && pathname === "/api/saved") {
        let payload;
        try {
          payload = await readJsonBody(req);
        } catch (err) {
          return sendJson(res, err.statusCode ?? 400, { error: err.message });
        }

        const jobId = typeof payload?.jobId === "string" ? payload.jobId.trim() : "";
        if (!jobId) {
          return sendJson(res, 400, { error: "jobId is required" });
        }

        const jobs = await loadJobs();
        try {
          const saved = await addSavedJob(jobs, jobId, savedFilePath);
          return sendJson(res, 201, { saved });
        } catch (err) {
          if (err?.code === "UNKNOWN_JOB") {
            return sendJson(res, 404, { error: err.message });
          }
          throw err;
        }
      }

      if (req.method === "DELETE" && pathname.startsWith("/api/saved/")) {
        const jobId = decodeURIComponent(pathname.slice("/api/saved/".length)).trim();
        if (!jobId) {
          return sendJson(res, 400, { error: "jobId is required" });
        }

        const jobs = await loadJobs();
        const saved = await removeSavedJob(jobs, jobId, savedFilePath);
        return sendJson(res, 200, { saved });
      }

      if (req.method === "GET" && (pathname === "/" || pathname === "/app.js")) {
        const file = pathname === "/" ? "index.html" : "app.js";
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
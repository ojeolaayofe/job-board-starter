import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

async function withServer(fn) {
  const dir = await mkdtemp(join(tmpdir(), "job-board-saved-"));
  const savedFilePath = join(dir, "saved-jobs.json");
  const server = createApp({ savedFilePath });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fn({ baseUrl, savedFilePath });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
}

test("POST /api/saved saves a job, GET /api/saved returns it, and state persists across restarts", async () => {
  await withServer(async ({ baseUrl, savedFilePath }) => {
    const postRes = await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j1" })
    });
    assert.equal(postRes.status, 201);
    const postBody = await postRes.json();
    assert.equal(postBody.saved.length, 1);
    assert.equal(postBody.saved[0].id, "j1");

    const restartedServer = createApp({ savedFilePath });
    await new Promise((resolve) => restartedServer.listen(0, "127.0.0.1", resolve));
    const { port: port2 } = restartedServer.address();

    try {
      const getRes = await fetch(`http://127.0.0.1:${port2}/api/saved`);
      assert.equal(getRes.status, 200);
      const getBody = await getRes.json();
      assert.equal(getBody.saved.length, 1);
      assert.equal(getBody.saved[0].id, "j1");
    } finally {
      await new Promise((resolve) => restartedServer.close(resolve));
    }
  });
});

test("saving the same job twice keeps only one copy", async () => {
  await withServer(async ({ baseUrl }) => {
    for (let i = 0; i < 2; i += 1) {
      const res = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobId: "j3" })
      });
      assert.equal(res.status, 201);
    }

    const res = await fetch(`${baseUrl}/api/saved`);
    const body = await res.json();
    assert.equal(body.saved.filter((job) => job.id === "j3").length, 1);
  });
});

test("unknown jobId returns a clear 404 error without crashing", async () => {
  await withServer(async ({ baseUrl }) => {
    const res = await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "does-not-exist" })
    });
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(typeof body.error, "string");
    assert.ok(body.error.length > 0);
  });
});

test("DELETE /api/saved/:jobId removes a saved job", async () => {
  await withServer(async ({ baseUrl }) => {
    await fetch(`${baseUrl}/api/saved`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j2" })
    });

    const delRes = await fetch(`${baseUrl}/api/saved/j2`, { method: "DELETE" });
    assert.equal(delRes.status, 200);
    const delBody = await delRes.json();
    assert.equal(delBody.saved.length, 0);
  });
});
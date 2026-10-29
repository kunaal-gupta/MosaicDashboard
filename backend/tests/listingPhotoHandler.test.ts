import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createListingPhotoHandler } from "../routes/createListingPhotoHandler.js";
test("thumbnail handler serves hidden cache files and handles sendFile errors without leaking stack traces", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "photo-route-"));
  const dir = path.join(root, ".thumbnails");
  await mkdir(dir);
  const file = path.join(dir, "test.webp");
  await writeFile(file, Buffer.from("RIFFtestWEBP"));
  let missing = false;
  const app = express();
  app.get(
    "/photo",
    createListingPhotoHandler({
      get: async () => (missing ? path.join(dir, "missing.webp") : file),
    }),
  );
  let unhandled = 0;
  app.use(
    (
      _error: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      unhandled++;
      res.sendStatus(500);
    },
  );
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.once("listening", r));
  const port = (server.address() as import("node:net").AddressInfo).port;
  const url = `http://127.0.0.1:${port}/photo?file=/uploads/floor-plans/test.jpg&width=480`;
  try {
    let response = await fetch(url);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/webp");
    assert.equal(await response.text(), "RIFFtestWEBP");
    missing = true;
    response = await fetch(url);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error: "Photo unavailable." });
    assert.equal(unhandled, 0);
    assert.equal(
      (await fetch(`http://127.0.0.1:${port}/photo?file=../../secret`)).status,
      400,
    );
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    await rm(root, { recursive: true, force: true });
  }
});

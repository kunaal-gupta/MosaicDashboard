import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createSelfProfileHandler } from "../routes/createSelfProfileHandler.js";
import type { UserDTO } from "../services/userService.js";
test("agent self profile updates cannot change another user, privileges or internal fields", async () => {
  const original: UserDTO = {
    id: "agent-a",
    name: "Agent A",
    email: "a@example.test",
    role: "Agent",
    status: "Active",
    licenseNumber: "123",
    notes: "Private admin notes",
    profilePhoto: "/existing.jpg",
  };
  let saved: UserDTO = { ...original };
  let target = "";
  const handler = createSelfProfileHandler({
    getById: async (id) => {
      assert.equal(id, "agent-a");
      return original;
    },
    update: async (id, payload) => {
      target = id;
      saved = payload as UserDTO;
      return saved;
    },
  });
  const app = express();
  app.use(express.json());
  app.put(
    "/profile",
    (req, _res, next) => {
      req.user = {
        id: "agent-a",
        sessionId: "test-session",
        role: req.header("x-role") || "Agent",
      };
      next();
    },
    handler,
  );
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  try {
    const port = (server.address() as import("node:net").AddressInfo).port;
    const request = (body: unknown, role = "Agent") =>
      fetch(`http://127.0.0.1:${port}/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-role": role },
        body: JSON.stringify(body),
      });
    const res = await request({
      id: "victim",
      name: "  Updated Agent  ",
      email: "changed@example.test",
      role: "SuperAdmin",
      status: "Inactive",
      notes: "overwrite",
      profilePhoto: "https://arbitrary.test/file",
      company: "Company",
    });
    assert.equal(res.status, 200);
    const result = await res.json();
    assert.equal(target, "agent-a");
    assert.equal(saved.name, "Updated Agent");
    assert.equal(saved.role, "Agent");
    assert.equal(saved.status, "Active");
    assert.equal(saved.email, "a@example.test");
    assert.equal(saved.notes, original.notes);
    assert.equal(saved.profilePhoto, original.profilePhoto);
    assert(!("notes" in result));
    assert.equal((await request({ name: "" })).status, 400);
    assert.equal((await request({ name: { invalid: true } })).status, 400);
    assert.equal(
      (await request({ name: "Client" }, "Builder/Client")).status,
      403,
    );
    assert.equal((await request({ name: "Admin" }, "Admin")).status, 200);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

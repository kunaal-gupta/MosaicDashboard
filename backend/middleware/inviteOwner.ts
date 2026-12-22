import type { RequestHandler } from "express";
export const requireInviteOwner: RequestHandler = (req, res, next) => {
  if (!["Agent", "Admin", "SuperAdmin"].includes(req.user?.role || ""))
    return void res.sendStatus(403);
  const agentId = String(
    req.method === "GET" ? req.query.agentId || "" : req.body?.agentId || "",
  ).trim();
  if (req.user?.role !== "SuperAdmin" && agentId !== req.user?.id)
    return void res.sendStatus(403);
  next();
};

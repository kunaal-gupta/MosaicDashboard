import { Router } from "express";
import type { Pool } from "pg";
import type { RequestHandler } from "express";

import { validReportTimeZone } from "../shared/reportSchedule.js";
import { notificationKinds } from "../services/adminNotificationService.js";
export function createAdminNotificationsRouter(
  pool: Pool,
  requireAuth: RequestHandler,
  requireSuperAdmin: RequestHandler,
  sendNow?: (
    kind: (typeof notificationKinds)[number],
  ) => Promise<number | undefined>,
) {
  const router = Router();
  router.use(requireAuth, requireSuperAdmin);
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.get("/", async (_req, res) => {
    const [settings, admins, deliveries] = await Promise.all([
      pool.query(
        'SELECT kind,recipient_ids AS "recipientIds",report_hour AS "reportHour",report_time AS "reportTime",report_timezone AS "reportTimezone" FROM public.admin_notification_settings ORDER BY kind',
      ),
      pool.query(
        "SELECT userid AS id,full_name AS name,email FROM public.users WHERE access_role='SuperAdmin' AND status='Active' ORDER BY full_name",
      ),
      pool.query(
        'SELECT id,kind,recipient_id AS "recipientId",created_at AS "createdAt",sent_at AS "sentAt",attempts,last_error AS "lastError" FROM public.admin_notification_outbox ORDER BY id DESC LIMIT 50',
      ),
    ]);
    res.json({
      settings: settings.rows.map((setting) => ({
        ...setting,
        recipientIds: setting.recipientIds.filter((id: string) =>
          admins.rows.some((admin) => admin.id === id),
        ),
      })),
      admins: admins.rows,
      deliveries: deliveries.rows,
      sender:
        process.env.NOTIFICATION_EMAIL_FROM || process.env.EMAIL_FROM || null,
    });
  });
  router.put("/:kind", async (req, res) => {
    const kind = String(req.params.kind);
    const ids = req.body?.recipientIds;
    const hour = req.body?.reportHour ?? 23;
    const reportTime =
      req.body?.reportTime ?? `${String(hour).padStart(2, "0")}:00`;
    const reportTimezone = req.body?.reportTimezone ?? "UTC";
    if (
      !notificationKinds.includes(kind as (typeof notificationKinds)[number]) ||
      !Array.isArray(ids) ||
      ids.length > 500 ||
      ids.some((id) => typeof id !== "string") ||
      !Number.isInteger(hour) ||
      hour < 0 ||
      hour > 23 ||
      typeof reportTime !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(reportTime) ||
      !validReportTimeZone(reportTimezone)
    )
      return res.status(400).json({
        error:
          "Choose valid recipients, a time in HH:mm format, and Mountain Time or UTC.",
      });
    const unique = [...new Set(ids)];
    const valid = await pool.query(
      "SELECT userid FROM public.users WHERE userid=ANY($1::text[]) AND access_role='SuperAdmin' AND status='Active'",
      [unique],
    );
    if (valid.rowCount !== unique.length)
      return res.status(400).json({
        error:
          "Recipients must be active superadmins. Refresh the list and try again.",
      });
    await pool.query(
      "UPDATE public.admin_notification_settings SET recipient_ids=$2,report_hour=$3,report_time=$4,report_timezone=$5,updated_at=now() WHERE kind=$1",
      [kind, unique, hour, reportTime, reportTimezone],
    );
    res.json({ success: true });
  });
  router.post("/send/:kind", async (req, res) => {
    const kind = String(req.params.kind);
    if (!notificationKinds.includes(kind as (typeof notificationKinds)[number]))
      return res.status(400).json({ error: "Invalid notification type." });
    if (!sendNow)
      return res
        .status(503)
        .json({ error: "Manual notifications are unavailable." });
    const queued = await sendNow(kind as (typeof notificationKinds)[number]);
    if (!queued)
      return res
        .status(400)
        .json({
          error:
            "Save at least one active superadmin recipient before sending.",
        });
    res
      .status(202)
      .json({
        message: "Report queued for delivery to the selected recipients.",
        queued,
      });
  });
  router.post("/retry/:id", async (req, res) => {
    if (!/^\d+$/.test(String(req.params.id)))
      return res.status(400).json({ error: "Invalid notification ID." });
    const result = await pool.query(
      "UPDATE public.admin_notification_outbox SET attempts=0,next_attempt_at=now() WHERE id=$1 AND sent_at IS NULL RETURNING id",
      [req.params.id],
    );
    if (!result.rowCount)
      return res.status(404).json({ error: "Pending notification not found." });
    res.json({ success: true });
  });
  return router;
}

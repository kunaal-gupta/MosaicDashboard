import type { Pool } from "pg";
export const notificationKinds = [
  "access_request",
  "daily_buildbase",
  "inquiry",
] as const;
export type NotificationKind = (typeof notificationKinds)[number];
export type AdminMail = {
  to: string;
  subject: string;
  body: string;
  details?: unknown;
};
export function createAdminNotifications(
  db: Pool,
  send: (message: AdminMail) => Promise<void>,
) {
  async function enqueue(
    kind: NotificationKind,
    key: string,
    subject: string,
    body: string,
    details?: unknown,
  ) {
    await db.query(
      `INSERT INTO public.admin_notification_outbox(event_key,kind,recipient_id,subject,body,details)
      SELECT $1,$2,u.userid,$3,$4,$5::jsonb FROM public.users u
      JOIN public.admin_notification_settings s ON s.kind=$2 AND u.userid=ANY(s.recipient_ids)
      WHERE u.access_role='SuperAdmin' AND u.status='Active'
      ON CONFLICT(event_key,recipient_id) DO NOTHING`,
      [key, kind, subject, body, details ? JSON.stringify(details) : null],
    );
  }
  async function dailyReport(now = new Date()) {
    const setting = (
      await db.query(
        "SELECT * FROM public.admin_notification_settings WHERE kind='daily_buildbase'",
      )
    ).rows[0];
    if (
      !setting?.recipient_ids.length ||
      now.getUTCHours() < setting.report_hour
    )
      return;
    const key = `daily_buildbase:${now.toISOString().slice(0, 10)}`;
    const queued = await db.query(
      "SELECT COUNT(*)::integer AS count FROM public.admin_notification_outbox WHERE event_key=$1 AND recipient_id=ANY($2::text[])",
      [key, setting.recipient_ids],
    );
    if (queued.rows[0].count >= setting.recipient_ids.length) return;
    const since = new Date(now.getTime() - 86400000);
    const [events, batches, schedule, lastSuccess] = await Promise.all([
      db.query(
        "SELECT * FROM public.buildbase_sync_events WHERE created_at >= $1 AND created_at <= $2 ORDER BY created_at",
        [since, now],
      ),
      db.query(
        "SELECT batch_id,applied_at,summary FROM public.buildbase_sync_batches WHERE applied_at >= $1 AND applied_at <= $2 ORDER BY applied_at",
        [since, now],
      ),
      db.query(
        "SELECT * FROM public.buildbase_sync_schedule ORDER BY updated_at DESC LIMIT 1",
      ),
      db.query(
        "SELECT created_at FROM public.buildbase_sync_events WHERE event_type='Apply' AND event_status='Completed' ORDER BY created_at DESC LIMIT 1",
      ),
    ]);
    const totals: Record<string, number> = {};
    for (const batch of batches.rows)
      for (const [field, value] of Object.entries(batch.summary || {}))
        if (typeof value === "number")
          totals[field] = (totals[field] || 0) + value;
    const errors = events.rows.filter(
      (event) => event.event_status === "Failed",
    );
    const details = {
      period: { from: since.toISOString(), to: now.toISOString() },
      totals,
      lastSuccessfulSync: lastSuccess.rows[0]?.created_at ?? null,
      schedule: schedule.rows[0] ?? null,
      events: events.rows,
      batches: batches.rows,
    };
    const body = [
      `Buildbase report: ${since.toISOString()} to ${now.toISOString()}`,
      `Last successful property sync: ${details.lastSuccessfulSync || "Never recorded"}`,
      `Last scheduled attempt: ${details.schedule?.last_run_at || "Never"} (${details.schedule?.last_status || "No status"})`,
      `Properties added: ${totals.propertiesInserted || 0}; updated/processed existing: ${totals.propertiesUpdated || 0}`,
      `Transactions added: ${totals.transactionsInserted || 0}; updated: ${totals.transactionsUpdated || 0}`,
      `Rows received: ${totals.receivedRows || 0}; processed: ${totals.processedRows || 0}; skipped: ${totals.skippedRows || 0}`,
      `Sync batches: ${batches.rows.length}; activity events: ${events.rows.length}; errors: ${errors.length}`,
      ...errors.map(
        (event) =>
          `${event.created_at}: ${event.event_type}: ${event.details?.error || JSON.stringify(event.details)}`,
      ),
      "The attached JSON contains the full activity, errors, property changes recorded in each batch, and schedule details.",
    ].join("\n");
    await enqueue(
      "daily_buildbase",
      key,
      `Radar daily Buildbase report — ${now.toISOString().slice(0, 10)}`,
      body,
      details,
    );
  }
  async function processQueue() {
    const client = await db.connect();
    let locked = false;
    try {
      locked = (
        await client.query(
          "SELECT pg_try_advisory_lock(hashtext('radar-admin-notifications')) AS acquired",
        )
      ).rows[0].acquired;
      if (!locked) return;
      const pending =
        await client.query(`SELECT o.*,u.email FROM public.admin_notification_outbox o
        JOIN public.users u ON u.userid=o.recipient_id
        JOIN public.admin_notification_settings s ON s.kind=o.kind
        WHERE o.sent_at IS NULL AND o.attempts<5 AND o.next_attempt_at<=now()
        AND u.access_role='SuperAdmin' AND u.status='Active' AND u.userid=ANY(s.recipient_ids)
        ORDER BY o.id LIMIT 20`);
      for (const item of pending.rows) {
        try {
          await send({
            to: item.email,
            subject: item.subject,
            body: item.body,
            details: item.details,
          });
          await client.query(
            "UPDATE public.admin_notification_outbox SET sent_at=now(),attempts=attempts+1,last_error=NULL WHERE id=$1",
            [item.id],
          );
        } catch {
          await client.query(
            "UPDATE public.admin_notification_outbox SET attempts=attempts+1,last_error=$2,next_attempt_at=now()+interval '15 minutes' WHERE id=$1",
            [
              item.id,
              "Email delivery failed. Verify the no-reply mailbox, Azure Mail.Send permission and sender configuration.",
            ],
          );
        }
      }
    } finally {
      if (locked)
        await client.query(
          "SELECT pg_advisory_unlock(hashtext('radar-admin-notifications'))",
        );
      client.release();
    }
  }
  return { enqueue, dailyReport, processQueue };
}

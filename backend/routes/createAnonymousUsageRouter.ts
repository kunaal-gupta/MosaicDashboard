import { COMMUNITY_LOCATIONS } from "../shared/communityLocations.js";
import { Router, type RequestHandler } from "express";
import type { Pool } from "pg";
import {
  anonymousRetentionDays,
  excludeKnownBrowser,
} from "../services/anonymousUsage.js";
const uuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
const text = (value: unknown, max = 120) =>
  typeof value === "string" && !value.includes("@") && !value.includes("://")
    ? value.trim().slice(0, max)
    : null;
const pages = new Set([
  "LANDING",
  "DASHBOARD",
  "SEARCH",
  "QUICK_POSSESSION",
  "PRICE_DROPS",
  "HOTLIST",
  "MODELS",
  "ACTIVE_HOMES",
  "SOLD_HOMES",
  "NOT_FOUND",
  "FAVORITES",
]);
export function createAnonymousUsageRouter(
  pool: Pool,
  requireAuth: RequestHandler,
) {
  const router = Router();
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.get("/policy", (_req, res) =>
    res.json({
      consentVersion: "usage-v1",
      retentionDays: anonymousRetentionDays(),
    }),
  );
  router.post("/export", async (req, res) => {
    const b = req.body || {};
    if (!uuid(b.visitorId) || !uuid(b.sessionId))
      return void res.sendStatus(400);
    try {
      const owns = await pool.query(
        "SELECT 1 FROM public.anonymous_usage_sessions WHERE session_id=$1 AND visitor_id=$2",
        [b.sessionId, b.visitorId],
      );
      if (!owns.rowCount)
        return void res
          .status(404)
          .json({ error: "No matching analytics records for this browser." });
      const [visitor, sessions, events] = await Promise.all([
        pool.query(
          "SELECT visitor_id,created_at,consent_version FROM public.anonymous_usage_visitors WHERE visitor_id=$1",
          [b.visitorId],
        ),
        pool.query(
          "SELECT session_id,visitor_id,started_at,last_seen_at,active_seconds,referrer_host,device FROM public.anonymous_usage_sessions WHERE visitor_id=$1 AND last_seen_at>=now()-make_interval(days=>$2)",
          [b.visitorId, anonymousRetentionDays()],
        ),
        pool.query(
          "SELECT e.event_id,e.session_id,e.kind,e.page,e.community,e.model,e.property_id,e.occurred_at FROM public.anonymous_usage_events e JOIN public.anonymous_usage_sessions s USING(session_id) WHERE s.visitor_id=$1 AND e.occurred_at>=now()-make_interval(days=>$2)",
          [b.visitorId, anonymousRetentionDays()],
        ),
      ]);
      res.json({
        visitor: visitor.rows[0],
        sessions: sessions.rows,
        events: events.rows,
      });
    } catch {
      res.status(503).json({ error: "Unable to export analytics records." });
    }
  });
  router.post("/identify", requireAuth, async (req, res) => {
    if (!uuid(req.body?.visitorId)) return void res.sendStatus(400);
    try {
      await excludeKnownBrowser(pool, req.body.visitorId);
      res.sendStatus(204);
    } catch {
      res.status(503).json({ error: "Usage exclusion unavailable" });
    }
  });
  router.post("/withdraw", async (req, res) => {
    const b = req.body || {};
    if (!uuid(b.visitorId) || !uuid(b.sessionId))
      return void res.sendStatus(400);
    try {
      const owns = await pool.query(
        "SELECT 1 FROM public.anonymous_usage_sessions WHERE session_id=$1 AND visitor_id=$2",
        [b.sessionId, b.visitorId],
      );
      if (owns.rowCount) await excludeKnownBrowser(pool, b.visitorId);
      res.sendStatus(204);
    } catch {
      res.status(503).json({
        error: "Unable to remove analytics records. Retry withdrawal.",
      });
    }
  });
  router.post(
    "/",
    (req, res, next) =>
      req.headers.authorization ? requireAuth(req, res, next) : next(),
    async (req, res) => {
      const b = req.body || {};
      if (
        req.get("DNT") === "1" ||
        /bot|spider|crawler|headless/i.test(req.get("user-agent") || "")
      )
        return void res.sendStatus(204);
      if (!uuid(b.visitorId) || !uuid(b.sessionId))
        return void res.sendStatus(400);
      try {
        if (req.user) {
          await excludeKnownBrowser(pool, b.visitorId);
          return void res.sendStatus(204);
        }
        if (b.consentVersion !== "usage-v1") return void res.sendStatus(204);
        if (
          ![
            "PAGE_VIEW",
            "COMMUNITY_VIEW",
            "PROPERTY_VIEW",
            "MODEL_VIEW",
            "HEARTBEAT",
            "SEARCH",
          ].includes(b.kind) ||
          !pages.has(b.page)
        )
          return void res.sendStatus(400);
        if (b.kind !== "HEARTBEAT" && !uuid(b.eventId))
          return void res.sendStatus(400);
        if (!["Desktop", "Mobile", "Tablet"].includes(b.device))
          return void res.sendStatus(400);
        let host: string | null = null;
        try {
          if (b.referrerHost) {
            const url = new URL(`https://${b.referrerHost}`);
            if (url.hostname === b.referrerHost && url.hostname.length <= 253)
              host = url.hostname;
          }
        } catch {
          /* Ignore invalid referrer metadata. */
        }
        const community =
          COMMUNITY_LOCATIONS.find(
            (item) =>
              item.name.toLowerCase() ===
              String(b.community || "")
                .trim()
                .toLowerCase(),
          )?.name || null;
        if (b.kind === "COMMUNITY_VIEW" && !community)
          return void res.sendStatus(204);
        await pool.query(
          `WITH visitor AS (INSERT INTO public.anonymous_usage_visitors(visitor_id,consent_version) VALUES($1,'usage-v1') ON CONFLICT(visitor_id) DO UPDATE SET visitor_id=EXCLUDED.visitor_id,consent_version=EXCLUDED.consent_version,excluded=public.anonymous_usage_visitors.excluded RETURNING visitor_id,excluded), session AS (
 INSERT INTO public.anonymous_usage_sessions(session_id,visitor_id,referrer_host,device) SELECT $2,visitor_id,$3,$4 FROM visitor WHERE NOT excluded
 ON CONFLICT(session_id) DO UPDATE SET last_seen_at=now(),active_seconds=public.anonymous_usage_sessions.active_seconds+CASE WHEN $5='HEARTBEAT' AND now()-public.anonymous_usage_sessions.last_seen_at BETWEEN interval '10 seconds' AND interval '60 seconds' THEN LEAST(30,EXTRACT(EPOCH FROM now()-public.anonymous_usage_sessions.last_seen_at)::integer) ELSE 0 END WHERE public.anonymous_usage_sessions.visitor_id=EXCLUDED.visitor_id RETURNING session_id)
 INSERT INTO public.anonymous_usage_events(event_id,session_id,kind,page,community,model,property_id) SELECT $6,session_id,$5,$7,$8,$9,$10 FROM session WHERE $5<>'HEARTBEAT' AND ($5<>'PROPERTY_VIEW' OR EXISTS(SELECT 1 FROM public.properties WHERE property_id::text=$10 AND is_our_inventory IS TRUE AND is_hidden IS NOT TRUE)) AND ($5<>'MODEL_VIEW' OR EXISTS(SELECT 1 FROM public.floor_plans WHERE floor_plan_id::text=$9 OR lower(model_type)=lower($9))) AND (SELECT COUNT(*) FROM public.anonymous_usage_events WHERE session_id=$2 AND occurred_at>now()-interval '1 minute')<60 ON CONFLICT(event_id) DO NOTHING`,
          [
            b.visitorId,
            b.sessionId,
            host,
            b.device,
            b.kind,
            b.kind === "HEARTBEAT" ? null : b.eventId,
            b.page,
            community,
            text(b.model),
            text(b.propertyId, 64),
          ],
        );
        res.sendStatus(204);
      } catch {
        res.status(503).json({ error: "Usage recording unavailable" });
      }
    },
  );
  return router;
}

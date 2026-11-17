import type { Pool } from "pg";
export const ANONYMOUS_USAGE_SCHEMA = `
CREATE TABLE IF NOT EXISTS public.anonymous_usage_visitors(visitor_id UUID PRIMARY KEY,excluded BOOLEAN NOT NULL DEFAULT false,created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.anonymous_usage_sessions(session_id UUID PRIMARY KEY,visitor_id UUID NOT NULL REFERENCES public.anonymous_usage_visitors ON DELETE CASCADE,started_at TIMESTAMPTZ NOT NULL DEFAULT now(),last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),active_seconds INTEGER NOT NULL DEFAULT 0,referrer_host TEXT,device TEXT);
CREATE INDEX IF NOT EXISTS idx_anonymous_sessions_visitor ON public.anonymous_usage_sessions(visitor_id,started_at);
CREATE INDEX IF NOT EXISTS idx_anonymous_sessions_time ON public.anonymous_usage_sessions(started_at);
CREATE TABLE IF NOT EXISTS public.anonymous_usage_events(event_id UUID PRIMARY KEY,session_id UUID NOT NULL REFERENCES public.anonymous_usage_sessions ON DELETE CASCADE,kind TEXT NOT NULL CHECK(kind IN ('PAGE_VIEW','COMMUNITY_VIEW','MODEL_VIEW','PROPERTY_VIEW')),page TEXT NOT NULL,community TEXT,model TEXT,property_id TEXT,occurred_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS idx_anonymous_events_time ON public.anonymous_usage_events(occurred_at);
CREATE INDEX IF NOT EXISTS idx_anonymous_events_session ON public.anonymous_usage_events(session_id,occurred_at);

ALTER TABLE public.anonymous_usage_visitors ADD COLUMN IF NOT EXISTS consent_version TEXT;
ALTER TABLE public.anonymous_usage_events DROP CONSTRAINT IF EXISTS anonymous_usage_events_kind_check;
ALTER TABLE public.anonymous_usage_events ADD CONSTRAINT anonymous_usage_events_kind_check CHECK(kind IN ('PAGE_VIEW','COMMUNITY_VIEW','MODEL_VIEW','PROPERTY_VIEW','SEARCH'));
`;
export function anonymousRetentionDays() {
  const days = Number(process.env.ANONYMOUS_USAGE_RETENTION_DAYS || 30);
  return Number.isInteger(days) && days >= 1 && days <= 365 ? days : 30;
}
export async function cleanAnonymousUsage(pool: Pool) {
  const days = anonymousRetentionDays();
  await pool.query(
    "DELETE FROM public.anonymous_usage_events WHERE occurred_at<now()-make_interval(days=>$1)",
    [days],
  );
  await pool.query(
    "DELETE FROM public.anonymous_usage_sessions WHERE last_seen_at<now()-make_interval(days=>$1)",
    [days],
  );
  await pool.query(
    "DELETE FROM public.anonymous_usage_visitors v WHERE created_at<now()-make_interval(days=>$1) AND NOT EXISTS(SELECT 1 FROM public.anonymous_usage_sessions s WHERE s.visitor_id=v.visitor_id)",
    [days],
  );
}
export async function excludeKnownBrowser(pool: Pool, visitorId: string) {
  await pool.query(
    `WITH known AS (INSERT INTO public.anonymous_usage_visitors(visitor_id,excluded) VALUES($1,true) ON CONFLICT(visitor_id) DO UPDATE SET excluded=true RETURNING visitor_id) DELETE FROM public.anonymous_usage_sessions WHERE visitor_id IN(SELECT visitor_id FROM known)`,
    [visitorId],
  );
}
export async function fetchAnonymousUsage(pool: Pool, days: number) {
  const retentionDays = anonymousRetentionDays();
  days = Math.min(days, retentionDays);
  const base = `FROM public.anonymous_usage_events e JOIN public.anonymous_usage_sessions s USING(session_id) JOIN public.anonymous_usage_visitors v USING(visitor_id) WHERE NOT v.excluded AND e.occurred_at>=now()-make_interval(days=>$1)`;
  const [
    summary,
    daily,
    pages,
    communities,
    models,
    properties,
    referrers,
    devices,
    recent,
  ] = await Promise.all([
    pool.query(
      `SELECT COUNT(DISTINCT s.visitor_id)::integer AS browsers,COUNT(*)::integer AS visits,COUNT(*) FILTER(WHERE s.last_seen_at>=now()-interval '5 minutes')::integer AS "activeNow",COALESCE(ROUND(AVG(s.active_seconds)),0)::integer AS "averageActiveSeconds",(SELECT COUNT(*)::integer ${base} AND e.kind='PAGE_VIEW') AS "pageViews",(SELECT COUNT(*)::integer ${base} AND e.kind<>'PAGE_VIEW') AS interactions FROM public.anonymous_usage_sessions s JOIN public.anonymous_usage_visitors v USING(visitor_id) WHERE NOT v.excluded AND s.started_at>=now()-make_interval(days=>$1)`,
      [days],
    ),
    pool.query(
      `SELECT (e.occurred_at AT TIME ZONE 'UTC')::date::text AS day,COUNT(DISTINCT s.visitor_id)::integer AS browsers,COUNT(*) FILTER(WHERE e.kind='PAGE_VIEW')::integer AS views ${base} GROUP BY 1 ORDER BY 1`,
      [days],
    ),
    ...["page", "community", "model", "property_id"].map((column) =>
      pool.query(
        `SELECT e.${column} AS id,${column === "property_id" ? "COALESCE((SELECT p.address FROM public.properties p WHERE p.property_id::text=e.property_id AND p.is_our_inventory IS TRUE AND p.is_hidden IS NOT TRUE LIMIT 1),'Property unavailable')" : column === "model" ? "COALESCE((SELECT f.model_type FROM public.floor_plans f WHERE f.floor_plan_id::text=e.model OR lower(f.model_type)=lower(e.model) LIMIT 1),'Model unavailable')" : `e.${column}`} AS name,COUNT(*)::integer AS views,COUNT(DISTINCT s.visitor_id)::integer AS browsers ${base} AND e.${column} IS NOT NULL AND e.${column}<>'' ${column === "page" ? "AND e.kind='PAGE_VIEW'" : column === "community" ? "AND e.kind='COMMUNITY_VIEW'" : column === "model" ? "AND e.kind='MODEL_VIEW'" : "AND e.kind='PROPERTY_VIEW'"} GROUP BY e.${column} ORDER BY views DESC,name LIMIT 10`,
        [days],
      ),
    ),
    pool.query(
      `SELECT COALESCE(s.referrer_host,'Direct / unknown') AS name,COUNT(*)::integer AS visits FROM public.anonymous_usage_sessions s JOIN public.anonymous_usage_visitors v USING(visitor_id) WHERE NOT v.excluded AND s.started_at>=now()-make_interval(days=>$1) GROUP BY 1 ORDER BY visits DESC LIMIT 10`,
      [days],
    ),
    pool.query(
      `SELECT COALESCE(s.device,'Unknown') AS name,COUNT(*)::integer AS visits FROM public.anonymous_usage_sessions s JOIN public.anonymous_usage_visitors v USING(visitor_id) WHERE NOT v.excluded AND s.started_at>=now()-make_interval(days=>$1) GROUP BY 1 ORDER BY visits DESC`,
      [days],
    ),
    pool.query(
      `SELECT e.kind,e.page,e.community,e.model,e.property_id AS "propertyId",COALESCE((SELECT p.address FROM public.properties p WHERE p.property_id::text=e.property_id AND p.is_our_inventory IS TRUE AND p.is_hidden IS NOT TRUE LIMIT 1),(SELECT f.model_type FROM public.floor_plans f WHERE f.floor_plan_id::text=e.model OR lower(f.model_type)=lower(e.model) LIMIT 1),e.community,e.page) AS label,e.occurred_at AS at ${base} ORDER BY e.occurred_at DESC LIMIT 30`,
      [days],
    ),
  ]);
  return {
    days,
    retentionDays,
    summary: summary.rows[0],
    daily: daily.rows,
    pages: pages.rows,
    communities: communities.rows,
    models: models.rows,
    properties: properties.rows,
    referrers: referrers.rows,
    devices: devices.rows,
    recent: recent.rows,
    asOf: new Date().toISOString(),
  };
}

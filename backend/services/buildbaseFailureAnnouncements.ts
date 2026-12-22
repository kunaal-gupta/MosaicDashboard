import type { Pool } from 'pg';
import { defaultBuildbaseAnnouncementTemplate } from '../shared/buildbaseAnnouncementTemplate.js';
export const BUILDBASE_ANNOUNCEMENT_SCHEMA = `
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS automation_key TEXT;
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS staff_message TEXT;
CREATE TABLE IF NOT EXISTS public.buildbase_announcement_template (
 singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK(singleton), template JSONB NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_announcements_automation_key ON public.announcements(automation_key);
CREATE TABLE IF NOT EXISTS public.buildbase_api_health (
 singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK(singleton), observed_at TIMESTAMPTZ NOT NULL, is_healthy BOOLEAN NOT NULL
);`;

/** Serialize outcomes so a delayed older failure cannot revive a recovered alert. */
export async function recordBuildbaseApiHealth(pool: Pool, healthy: boolean, observedAt = new Date()) {
 const client = await pool.connect();
 try {
  await client.query('BEGIN');
  await client.query("SELECT pg_advisory_xact_lock(hashtext('mosaic-buildbase-api-announcement'))");
  const latest = await client.query(`INSERT INTO public.buildbase_api_health(singleton,observed_at,is_healthy)
   VALUES(TRUE,$1,$2) ON CONFLICT(singleton) DO UPDATE SET observed_at=EXCLUDED.observed_at,is_healthy=EXCLUDED.is_healthy
   WHERE buildbase_api_health.observed_at < EXCLUDED.observed_at
    OR (buildbase_api_health.observed_at = EXCLUDED.observed_at AND EXCLUDED.is_healthy)
   RETURNING singleton`, [observedAt, healthy]);
  if (latest.rowCount) {
   if (healthy) {
    await client.query(`UPDATE public.announcements SET is_active=FALSE,updated_at=$1
     WHERE automation_key LIKE 'buildbase-api:%' AND is_active=TRUE`, [observedAt]);
   } else {
    await client.query(`WITH settings AS (
     SELECT COALESCE((SELECT timezone FROM public.buildbase_sync_schedule ORDER BY updated_at DESC LIMIT 1),'America/Edmonton') AS zone,
      COALESCE((SELECT template FROM public.buildbase_announcement_template WHERE singleton), $2::jsonb) AS template
    ), local_event AS (
     SELECT $1::timestamptz AT TIME ZONE zone AS local_time, zone, template FROM settings
    ), rendered AS (
     SELECT key, replace(replace(replace(value, '{{date}}', to_char(local_time, 'YYYY-MM-DD')),
      '{{time}}', to_char(local_time, 'HH24:MI')), '{{timezone}}', zone) AS value
     FROM local_event, jsonb_each_text(template - 'pages')
    ), copy AS (
     SELECT jsonb_object_agg(key, value) AS fields FROM rendered
    ) INSERT INTO public.announcements
      (automation_key,title,message,staff_message,display,frequency,starts_at,expires_at,pages,is_active)
    SELECT 'buildbase-api:' || local_time::date::text,
     fields->>'title', fields->>'clientMessage', fields->>'staffMessage', fields->>'display', fields->>'frequency',
     $1, ((local_time::date+1)::timestamp AT TIME ZONE zone),
     ARRAY(SELECT jsonb_array_elements_text(template->'pages')), TRUE
    FROM local_event CROSS JOIN copy
    ON CONFLICT(automation_key) DO UPDATE SET
     title=EXCLUDED.title, message=EXCLUDED.message, staff_message=EXCLUDED.staff_message,
     display=EXCLUDED.display, frequency=EXCLUDED.frequency, pages=EXCLUDED.pages,
     is_active=TRUE, updated_at=$1, expires_at=EXCLUDED.expires_at`,
    [observedAt, JSON.stringify(defaultBuildbaseAnnouncementTemplate)]);
   }
  }
  await client.query('COMMIT');
 } catch (error) { await client.query('ROLLBACK'); throw error; }
 finally { client.release(); }
}

import type { Pool } from 'pg';
export const BUILDBASE_ANNOUNCEMENT_SCHEMA = `
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS automation_key TEXT;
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
     SELECT COALESCE((SELECT timezone FROM public.buildbase_sync_schedule ORDER BY updated_at DESC LIMIT 1),'America/Edmonton') AS zone
    ), day AS (
     SELECT ($1::timestamptz AT TIME ZONE zone)::date AS local_day,zone FROM settings
    ) INSERT INTO public.announcements(automation_key,title,message,display,frequency,starts_at,expires_at,pages,is_active)
    SELECT 'buildbase-api:' || local_day::text,'Inventory updates delayed',
     'Our inventory feed is temporarily unavailable. Listings may be out of date while we retry the update.',
     'banner','always',$1,((local_day+1)::timestamp AT TIME ZONE zone),ARRAY['all']::text[],TRUE FROM day
    ON CONFLICT(automation_key) DO UPDATE SET is_active=TRUE,updated_at=$1,expires_at=EXCLUDED.expires_at`, [observedAt]);
   }
  }
  await client.query('COMMIT');
 } catch (error) { await client.query('ROLLBACK'); throw error; }
 finally { client.release(); }
}

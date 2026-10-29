import type { Pool } from "pg";

export async function fetchAdminOperations(pool: Pool) {
  const queries = {
    inventory: `WITH latest AS (
      SELECT p.property_id,COALESCE(NULLIF(TRIM(p.property_builder),''),'Unassigned') AS builder,p.is_hidden,LOWER(TRIM(t.status)) AS status
      FROM public.properties p LEFT JOIN LATERAL (
        SELECT status FROM public.transactions WHERE property_id=p.property_id
        ORDER BY updated_on DESC,transaction_id DESC LIMIT 1
      ) t ON true WHERE p.is_our_inventory IS TRUE
    ) SELECT builder,
      GROUPING(builder)::integer AS overall,
      COUNT(*) FILTER(WHERE is_hidden IS NOT TRUE)::integer AS total,
      COUNT(*) FILTER(WHERE is_hidden IS NOT TRUE AND status='active')::integer AS active,
      COUNT(*) FILTER(WHERE is_hidden IS NOT TRUE AND status IN ('pending','written','conditional','written & conditional','written and conditional'))::integer AS pending,
      COUNT(*) FILTER(WHERE is_hidden IS NOT TRUE AND status='sold')::integer AS sold,
      COUNT(*) FILTER(WHERE is_hidden IS NOT TRUE AND (status IS NULL OR status NOT IN ('active','pending','written','conditional','written & conditional','written and conditional','sold')))::integer AS other,
      COUNT(*) FILTER(WHERE is_hidden IS TRUE)::integer AS hidden
      FROM latest GROUP BY GROUPING SETS ((builder),()) ORDER BY overall DESC,total DESC,builder`,
    buildbase: `SELECT
      (SELECT row_to_json(e) FROM (SELECT event_type AS type,event_status AS status,created_at AT TIME ZONE current_setting('TimeZone') AS at,details->>'error' AS error FROM public.buildbase_sync_events ORDER BY created_at DESC LIMIT 1) e) AS "lastEvent",
      (SELECT row_to_json(e) FROM (SELECT event_status AS status,created_at AT TIME ZONE current_setting('TimeZone') AS at,details->>'error' AS error FROM public.buildbase_sync_events WHERE event_type='Apply' ORDER BY created_at DESC LIMIT 1) e) AS "lastSync",
      (SELECT row_to_json(e) FROM (SELECT created_at AT TIME ZONE current_setting('TimeZone') AS at FROM public.buildbase_sync_events WHERE event_type='Apply' AND event_status='Completed' ORDER BY created_at DESC LIMIT 1) e) AS "lastSuccess",
      (SELECT row_to_json(s) FROM (SELECT enabled,run_at_time AS time,timezone,last_run_at AT TIME ZONE current_setting('TimeZone') AS "lastRunAt",last_status AS status,last_error AS error FROM public.buildbase_sync_schedule ORDER BY updated_at DESC LIMIT 1) s) AS schedule,
      (SELECT row_to_json(b) FROM (SELECT applied_at AT TIME ZONE current_setting('TimeZone') AS at,rolled_back_at IS NOT NULL AS "rolledBack",jsonb_build_object('received',summary->'receivedRows','processed',summary->'processedRows','added',summary->'propertiesInserted','updated',summary->'propertiesUpdated','transactionsAdded',summary->'transactionsInserted','transactionsUpdated',summary->'transactionsUpdated','skipped',summary->'skippedRows') AS summary FROM public.buildbase_sync_batches ORDER BY applied_at DESC LIMIT 1) b) AS "lastBatch"`,
    nhe: `SELECT
      (SELECT row_to_json(c) FROM (SELECT requested_at AS at,status_code AS status,response_count AS count,duration_ms AS "durationMs",error_message AS error FROM public.nhe_api_call_logs ORDER BY requested_at DESC,call_id DESC LIMIT 1) c) AS "lastCall",
      (SELECT row_to_json(c) FROM (SELECT requested_at AS at,response_count AS count FROM public.nhe_api_call_logs WHERE status_code>=200 AND status_code<300 ORDER BY requested_at DESC,call_id DESC LIMIT 1) c) AS "lastSuccess",
      (SELECT COUNT(*)::integer FROM public.nhe_api_call_logs WHERE requested_at>=now()-interval '24 hours') AS "calls24h",
      (SELECT COUNT(*)::integer FROM public.nhe_api_call_logs WHERE requested_at>=now()-interval '24 hours' AND status_code>=400) AS "errors24h",
      (SELECT COUNT(*)::integer FROM public.buildbase_inventory_export) AS "exportRows"`,
    admins: `SELECT u.userid AS id,u.full_name AS name,u.email,u.access_role AS role,u.status,
      GREATEST(u.last_active,MAX(s.last_seen_at)) AS "lastSeenAt",
      u.status='Active' AND COALESCE(BOOL_OR(s.logout_at IS NULL AND s.revoked_at IS NULL AND s.expires_at>now() AND s.last_seen_at>=now()-interval '5 minutes'),false) AS "isActive"
      FROM public.users u LEFT JOIN public.auth_sessions s ON s.user_id=u.userid
      WHERE u.access_role IN ('SuperAdmin','Admin') GROUP BY u.userid,u.full_name,u.email,u.access_role,u.status,u.last_active
      ORDER BY "isActive" DESC,u.full_name,u.userid`,
    insights: `SELECT
      (SELECT COUNT(*)::integer FROM public.users) AS users,
      (SELECT COUNT(*)::integer FROM public.users WHERE status='Active') AS "enabledUsers",
      (SELECT COUNT(*)::integer FROM public.access_requests WHERE LOWER(status)='pending') AS "pendingAccess",
      (SELECT COUNT(*)::integer FROM public.access_requests WHERE created_at>=now()-interval '7 days') AS "accessRequests7d",
      (SELECT COUNT(*)::integer FROM public.inventory_inquiries WHERE submitted_at>=now()-interval '7 days') AS "inquiries7d",
      (SELECT MAX(submitted_at) FROM public.inventory_inquiries) AS "lastInquiryAt",
      (SELECT COUNT(*)::integer FROM public.floor_plans WHERE NULLIF(TRIM(floor_plan_url),'') IS NOT NULL OR NULLIF(TRIM(floor_plan_pdf_path),'') IS NOT NULL) AS "modelsWithPdf",
      (SELECT COUNT(*)::integer FROM public.floor_plans WHERE NULLIF(TRIM(tour_3d_url),'') IS NOT NULL) AS "modelsWithTour"`,
  };
  const entries = Object.entries(queries);
  const results = await Promise.allSettled(
    entries.map(([, sql]) => pool.query(sql)),
  );
  const data: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  results.forEach((result, index) => {
    const key = entries[index][0];
    if (result.status === "fulfilled")
      data[key] =
        key === "admins" || key === "inventory"
          ? result.value.rows
          : result.value.rows[0];
    else {
      console.error(`Admin overview ${key} query failed`, result.reason);
      data[key] = null;
      errors[key] =
        `Unable to load ${key} details. Retry or check the server logs.`;
    }
  });
  return {
    ...data,
    errors,
    configuration: {
      buildbase: Boolean(
        process.env.BUILDBASE_APP_KEY?.trim() &&
        process.env.BUILDBASE_CLIENT_ID?.trim() &&
        process.env.BUILDBASE_REGION_ID?.trim(),
      ),
      nhe: Boolean(process.env.BASE44_API_KEY?.trim()),
    },
    asOf: new Date().toISOString(),
  };
}

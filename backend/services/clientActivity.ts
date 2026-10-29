import { createHash } from "node:crypto";
import type { Pool } from "pg";
export type ClientActivityInput = {
  kind: string;
  label?: string;
  community?: string;
  propertyId?: string;
  dashboardType?: string;
};
const kinds = new Set([
  "PAGE_VIEW",
  "COMMUNITY_VIEW",
  "PROPERTY_VIEW",
  "MODEL_VIEW",
  "FAVORITE_ADDED",
  "FAVORITE_REMOVED",
  "HOTLIST_ADDED",
  "HOTLIST_REMOVED",
]);
export const validViewKinds = new Set([
  "PAGE_VIEW",
  "COMMUNITY_VIEW",
  "PROPERTY_VIEW",
  "MODEL_VIEW",
]);
export async function recordClientActivity(
  pool: Pool,
  userId: string,
  sessionId: string | undefined,
  event: ClientActivityInput,
) {
  if (!kinds.has(event.kind)) return;
  const label = (event.label || "").slice(0, 200);
  const community = event.community?.slice(0, 160) || null;
  const propertyId = event.propertyId?.slice(0, 100) || null;
  const dashboard = event.dashboardType || null;
  const dedupeKey = validViewKinds.has(event.kind)
    ? createHash("sha256")
        .update(
          JSON.stringify([
            userId,
            sessionId || null,
            event.kind,
            label,
            community,
            propertyId,
            dashboard,
            Math.floor(Date.now() / 30000),
          ]),
        )
        .digest("hex")
    : null;
  await pool.query(
    `INSERT INTO public.client_activity(user_id,session_id,kind,label,community,property_id,dashboard_type,dedupe_key)
    SELECT u.userid,$2,$3,$4,$5,$6,$7,$8 FROM public.users u
    WHERE u.userid=$1 AND u.access_role='Builder/Client' AND u.status='Active'
      AND EXISTS (SELECT 1 FROM public.agent_client_access a WHERE a.client_id=u.userid AND a.status='ACTIVE')
      AND ($8::text IS NULL OR NOT EXISTS (SELECT 1 FROM public.client_activity e WHERE e.user_id=u.userid AND e.session_id IS NOT DISTINCT FROM $2::uuid
        AND e.kind=$3 AND e.label=$4 AND e.property_id IS NOT DISTINCT FROM $6::text
        AND e.community IS NOT DISTINCT FROM $5::text AND e.dashboard_type IS NOT DISTINCT FROM $7::text
        AND e.occurred_at>now()-interval '30 seconds')) ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,
    [
      userId,
      sessionId || null,
      event.kind,
      label,
      community,
      propertyId,
      dashboard,
      dedupeKey,
    ],
  );
}

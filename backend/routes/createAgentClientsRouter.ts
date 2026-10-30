import { normalizeInvitePermissions } from "../shared/invitePermissions.js";
import { Router, type RequestHandler } from "express";
import type { Pool } from "pg";
import {
  recordClientActivity,
  validViewKinds,
} from "../services/clientActivity.js";

export function createAgentClientsRouter(
  pool: Pool,
  requireAuth: RequestHandler,
) {
  const router = Router();
  router.use(requireAuth);
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.post("/activity", async (req, res) => {
    if (req.user?.role !== "Builder/Client") return res.sendStatus(204);
    const { kind, label, community, propertyId, dashboardType } =
      req.body || {};
    if (
      !validViewKinds.has(kind) ||
      [label, community, propertyId].some(
        (value) => value != null && typeof value !== "string",
      ) ||
      (dashboardType && !["INVENTORY", "ANALYTICS"].includes(dashboardType))
    )
      return res.status(400).json({ error: "Invalid activity event" });
    try {
      // Retain meaningful category visits, but never record generic page openings.
      if (
        kind === "PAGE_VIEW" &&
        ![
          "QUICK_POSSESSION",
          "PRICE_DROPS",
          "HOTLIST",
          "MODELS",
          "ACTIVE_HOMES",
          "SOLD_HOMES",
          "SEARCH",
        ].includes(label)
      )
        return res.sendStatus(204);
      let canonicalLabel = label;
      let canonicalCommunity = community;
      if (kind === "PROPERTY_VIEW") {
        const { rows } = await pool.query(
          "SELECT address,community FROM public.properties WHERE property_id::text=$1 AND is_hidden IS NOT TRUE",
          [propertyId || ""],
        );
        if (!rows[0]) return res.sendStatus(204);
        canonicalLabel = rows[0].address;
        canonicalCommunity = rows[0].community;
      } else if (kind === "MODEL_VIEW") {
        const { rows } = await pool.query(
          "SELECT model_type FROM public.floor_plans WHERE floor_plan_id::text=$1 OR model_type=$1 LIMIT 1",
          [label || ""],
        );
        if (!rows[0]) return res.sendStatus(204);
        canonicalLabel = rows[0].model_type;
      }
      await recordClientActivity(pool, req.user.id, req.user.sessionId, {
        kind,
        label: canonicalLabel,
        community: canonicalCommunity,
        propertyId,
        dashboardType,
      });
      return res.sendStatus(204);
    } catch (error) {
      console.error("Client activity recording failed", error);
      return res.status(503).json({ error: "Activity recording unavailable" });
    }
  });
  router.use((req, res, next) =>
    ["Agent", "Admin", "SuperAdmin"].includes(req.user?.role || "")
      ? next()
      : void res.sendStatus(403),
  );
  router.get("/", async (req, res) => {
    const agentId = req.user!.role === "SuperAdmin" ? null : req.user!.id;
    try {
      const [clients, invites] = await Promise.all([
        pool.query(
          `SELECT a.relationship_id AS id,a.agent_id AS "agentId",owner.full_name AS "agentName",a.client_id AS "clientId",a.status AS "relationshipStatus",a.permissions,a.created_at AS "linkedAt",u.full_name AS name,u.email,u.company,u.status,
          GREATEST(u.last_active,presence.last_seen) AS "lastSeenAt",
          u.status='Active' AND COALESCE(presence.online,false) AS "isActive",
          (SELECT COUNT(*)::integer FROM public.user_favorites f JOIN public.properties p ON p.property_id=f.property_id WHERE f.user_id=u.userid AND p.is_hidden IS NOT TRUE) AS favorites,
          (SELECT COUNT(*)::integer FROM public.user_hotlist_properties h JOIN public.properties p ON p.property_id=h.property_id WHERE h.user_id=u.userid AND p.is_hidden IS NOT TRUE) AS hotlist,
          (SELECT COUNT(*)::integer FROM public.client_activity WHERE user_id=u.userid AND occurred_at>=a.created_at AND kind='PROPERTY_VIEW') AS "propertyViews"
          FROM public.agent_client_access a JOIN public.users u ON u.userid=a.client_id JOIN public.users owner ON owner.userid=a.agent_id
          LEFT JOIN LATERAL (SELECT MAX(last_seen_at) AS last_seen,BOOL_OR(logout_at IS NULL AND revoked_at IS NULL AND expires_at>now() AND last_seen_at>=now()-interval '5 minutes') AS online FROM public.auth_sessions WHERE user_id=u.userid) presence ON true
          WHERE ($1::text IS NULL OR a.agent_id=$1) AND u.access_role='Builder/Client'
          ORDER BY "isActive" DESC,"lastSeenAt" DESC NULLS LAST,u.full_name`,
          [agentId],
        ),
        pool.query(
          `SELECT ci.invite_id AS id,ci.client_name AS name,ci.invite_email AS email,ci.status,ci.created_at AS "invitedAt",owner.full_name AS "agentName"
          FROM public.client_invites ci JOIN public.users owner ON owner.userid=ci.agent_id
          WHERE ($1::text IS NULL OR ci.agent_id=$1) AND ci.invite_access_role='Builder/Client' AND ci.accepted_client_id IS NULL ORDER BY ci.created_at DESC`,
          [agentId],
        ),
      ]);
      // Revoked relationships remain listed, but their ongoing activity is not exposed.
      res.json({
        clients: clients.rows.map((row) =>
          row.relationshipStatus === "ACTIVE"
            ? row
            : {
                ...row,
                lastSeenAt: null,
                isActive: false,
                favorites: null,
                hotlist: null,
                propertyViews: null,
              },
        ),
        invites: invites.rows,
        asOf: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Agent client directory failed", error);
      res
        .status(500)
        .json({ error: "Unable to load your clients. Please retry." });
    }
  });
  router.get("/inquiries", async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT i.inquiry_id AS id,u.full_name AS "clientName",u.email AS "clientEmail",i.phone,i.preferred_contact AS "preferredContact",i.timeline,i.home_type AS "homeType",i.message,i.property_id AS "propertyId",i.property_address AS address,i.property_community AS community,i.property_model AS model,i.submitted_at AS at
        FROM public.inventory_inquiries i JOIN public.users u ON LOWER(TRIM(u.email))=LOWER(TRIM(i.email))
        WHERE u.access_role='Builder/Client' AND ($2::text IS NULL OR u.userid=$2) AND EXISTS (SELECT 1 FROM public.agent_client_access a WHERE a.client_id=u.userid AND a.status='ACTIVE' AND i.submitted_at>=a.created_at AND ($1::text IS NULL OR a.agent_id=$1))
        ORDER BY i.submitted_at DESC,i.inquiry_id DESC`,
        [
          req.user!.role === "SuperAdmin" ? null : req.user!.id,
          typeof req.query.clientId === "string" ? req.query.clientId : null,
        ],
      );
      res.json({ inquiries: result.rows });
    } catch (error) {
      console.error("Client inquiries failed", error);
      res
        .status(500)
        .json({ error: "Unable to load client inquiries. Please retry." });
    }
  });
  router.patch("/:relationshipId/permissions", async (req, res) => {
    const id = String(req.params.relationshipId);
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      )
    )
      return void res.sendStatus(404);
    const input = req.body?.permissions;
    const flags = [
      "inventoryAccess",
      "analyticsAccess",
      "quickPossessionAccess",
      "promotionalsAccess",
      "modelsAccess",
    ];
    if (
      !input ||
      typeof input !== "object" ||
      flags.some((key) => typeof input[key] !== "boolean") ||
      ["inventoryCommunities", "analyticsCommunities"].some(
        (key) =>
          !Array.isArray(input[key]) ||
          input[key].length > 500 ||
          input[key].some(
            (value: unknown) => typeof value !== "string" || value.length > 160,
          ),
      )
    )
      return void res.status(400).json({ error: "Invalid client permissions" });
    const permissions = normalizeInvitePermissions(input);
    if (!flags.some((key) => input[key]))
      return void res
        .status(400)
        .json({ error: "Enable at least one module for this client" });
    try {
      const result = await pool.query(
        `UPDATE public.agent_client_access a SET permissions=$3::jsonb,updated_at=now()
        WHERE relationship_id=$1 AND status='ACTIVE' AND ($2::text IS NULL OR agent_id=$2)
        AND EXISTS (SELECT 1 FROM public.users u WHERE u.userid=a.client_id AND u.access_role='Builder/Client')
        RETURNING permissions,updated_at AS "updatedAt"`,
        [
          id,
          req.user!.role === "SuperAdmin" ? null : req.user!.id,
          JSON.stringify(permissions),
        ],
      );
      if (!result.rows[0])
        return void res
          .status(404)
          .json({ error: "Client not found or access is no longer active" });
      res.json(result.rows[0]);
    } catch (error) {
      console.error("Client permissions update failed", error);
      res
        .status(500)
        .json({ error: "Unable to update client permissions. Please retry." });
    }
  });
  router.get("/:relationshipId", async (req, res) => {
    const id = String(req.params.relationshipId);
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      )
    )
      return res.sendStatus(404);
    try {
      const found = await pool.query(
        `SELECT a.*,u.full_name AS name,u.email,u.company,u.status AS "accountStatus" FROM public.agent_client_access a JOIN public.users u ON u.userid=a.client_id
        WHERE a.relationship_id=$1 AND ($2::text IS NULL OR a.agent_id=$2) AND u.access_role='Builder/Client' AND a.status='ACTIVE'`,
        [id, req.user!.role === "SuperAdmin" ? null : req.user!.id],
      );
      const relationship = found.rows[0];
      if (!relationship)
        return res
          .status(404)
          .json({ error: "Client not found or access is no longer active" });
      const before =
        typeof req.query.before === "string" ? req.query.before : null;
      if (
        before &&
        (!/^\d{1,19}$/.test(before) || BigInt(before) > 9223372036854775807n)
      )
        return res.status(400).json({ error: "Invalid activity cursor" });
      const limit = 50;
      const cursor = before && /^\d+$/.test(before) ? before : null;
      const [
        activity,
        sessions,
        favorites,
        hotlist,
        reports,
        communities,
        interests,
      ] = await Promise.all([
        pool.query(
          `SELECT e.event_id::text AS id,e.kind,e.label,e.community,e.property_id AS "propertyId",e.dashboard_type AS "dashboardType",e.occurred_at AS at,p.address
          FROM public.client_activity e LEFT JOIN public.properties p ON p.property_id::text=e.property_id
          WHERE e.user_id=$1 AND e.occurred_at>=$2 AND (e.kind IN ('COMMUNITY_VIEW','PROPERTY_VIEW','MODEL_VIEW','HOTLIST_ADDED','HOTLIST_REMOVED') OR (e.kind='PAGE_VIEW' AND e.label IN ('QUICK_POSSESSION','PRICE_DROPS','HOTLIST','MODELS','ACTIVE_HOMES','SOLD_HOMES','SEARCH')))
          AND ($3::bigint IS NULL OR e.event_id<$3) ORDER BY e.event_id DESC LIMIT $4`,
          [relationship.client_id, relationship.created_at, cursor, limit + 1],
        ),
        pool.query(
          `SELECT session_id AS id,login_at AS "loginAt",last_seen_at AS "lastSeenAt",logout_at AS "logoutAt",logout_reason AS "logoutReason",expires_at AS "expiresAt",
          CASE WHEN logout_at IS NOT NULL OR revoked_at IS NOT NULL THEN 'Logged out' WHEN expires_at<=now() THEN 'Expired' WHEN last_seen_at>=now()-interval '5 minutes' THEN 'Active now' ELSE 'Idle' END AS status,
          GREATEST(0,EXTRACT(EPOCH FROM (COALESCE(logout_at,LEAST(last_seen_at,expires_at))-login_at)))::integer AS "durationSeconds"
          FROM public.auth_sessions WHERE user_id=$1 AND login_at>=$2 ORDER BY login_at DESC LIMIT 100`,
          [relationship.client_id, relationship.created_at],
        ),
        pool.query(
          `SELECT f.property_id AS id,f.dashboard_type AS "dashboardType",f.created_at AS at,p.address,p.community,p.model FROM public.user_favorites f JOIN public.properties p ON p.property_id=f.property_id WHERE f.user_id=$1 AND p.is_hidden IS NOT TRUE ORDER BY f.created_at DESC`,
          [relationship.client_id],
        ),
        pool.query(
          `SELECT h.property_id AS id,h.created_at AS at,p.address,p.community,p.model FROM public.user_hotlist_properties h JOIN public.properties p ON p.property_id=h.property_id WHERE h.user_id=$1 AND p.is_hidden IS NOT TRUE ORDER BY h.created_at DESC`,
          [relationship.client_id],
        ),
        pool.query(
          `SELECT log_id AS id,downloaded_at AS at,report_type AS type,file_name AS name,community,property_count AS count FROM public.report_download_logs WHERE downloaded_by=$1 AND downloaded_at>=$2 ORDER BY downloaded_at DESC LIMIT 100`,
          [relationship.client_id, relationship.created_at],
        ),
        pool.query(
          `SELECT community,COUNT(*)::integer AS views,MAX(occurred_at) AS "lastViewedAt" FROM public.client_activity WHERE user_id=$1 AND occurred_at>=$2 AND community IS NOT NULL AND kind IN ('COMMUNITY_VIEW','PROPERTY_VIEW') GROUP BY community ORDER BY views DESC,"lastViewedAt" DESC`,
          [relationship.client_id, relationship.created_at],
        ),
        pool.query(
          `SELECT kind,label,property_id AS "propertyId",community,dashboard_type AS "dashboardType",COUNT(*)::integer AS views,MAX(occurred_at) AS "lastViewedAt"
             FROM public.client_activity WHERE user_id=$1 AND occurred_at>=$2
             AND (kind IN ('PROPERTY_VIEW','MODEL_VIEW') OR (kind='PAGE_VIEW' AND label IN ('QUICK_POSSESSION','PRICE_DROPS','HOTLIST','MODELS','ACTIVE_HOMES','SOLD_HOMES','SEARCH')))
             GROUP BY kind,label,property_id,community,dashboard_type ORDER BY views DESC,"lastViewedAt" DESC`,
          [relationship.client_id, relationship.created_at],
        ),
      ]);
      res.json({
        interests: interests.rows,
        client: {
          id: relationship.client_id,
          name: relationship.name,
          email: relationship.email,
          company: relationship.company,
          status: relationship.accountStatus,
          permissions: relationship.permissions,
          linkedAt: relationship.created_at,
        },
        activity: activity.rows.slice(0, limit),
        nextCursor:
          activity.rows.length > limit ? activity.rows[limit - 1].id : null,
        sessions: sessions.rows,
        favorites: favorites.rows,
        hotlist: hotlist.rows,
        reports: reports.rows,
        communities: communities.rows,
      });
    } catch (error) {
      console.error("Agent client activity failed", error);
      res
        .status(500)
        .json({ error: "Unable to load client activity. Please retry." });
    }
  });
  return router;
}

import { fetchAnonymousUsage } from '../services/anonymousUsage.js';
import { fetchAdminOperations } from "../services/adminOverview.js";
import { Router } from "express";
import type { Pool } from "pg";
import type { RequestHandler } from "express";

export function createAdminOverviewRouter(
  pool: Pool,
  requireAuth: RequestHandler,
  requireSuperAdmin: RequestHandler,
) {
  const router = Router();
  router.use(requireAuth, requireSuperAdmin);
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.get("/", async (_req, res) => {
    const [presence, counts] = await Promise.all([
      pool.query(`SELECT u.userid AS id,u.full_name AS name,
      GREATEST(MAX(s.last_seen_at),u.last_active) AS "lastSeenAt",
      COALESCE(BOOL_OR(s.logout_at IS NULL AND s.revoked_at IS NULL AND s.expires_at>now() AND s.last_seen_at>=now()-interval '5 minutes'),false) AS "isActive"
      FROM public.users u LEFT JOIN public.auth_sessions s ON s.user_id=u.userid
      WHERE u.status='Active' GROUP BY u.userid,u.full_name,u.last_active
      HAVING GREATEST(MAX(s.last_seen_at),u.last_active) IS NOT NULL
      ORDER BY "isActive" DESC,"lastSeenAt" DESC`),
      pool.query(`SELECT (SELECT COUNT(*)::integer FROM public.inventory_inquiries) AS inquiries,
      (SELECT COUNT(*)::integer FROM public.floor_plans) AS "floorPlans",(SELECT COUNT(*)::integer FROM public.agencies) AS agencies`),
    ]);
    res.json({
      people: presence.rows,
      counts: counts.rows[0],
      asOf: new Date().toISOString(),
    });
  });
  router.get('/anonymous-usage',async(req,res)=>{const days=Number(req.query.days||30);if(![7,30,90].includes(days))return void res.status(400).json({error:'Invalid reporting period'});try{res.json(await fetchAnonymousUsage(pool,days));}catch{res.status(503).json({error:'Anonymous usage is unavailable. Check backend database initialization.'});}});
  router.get("/details", async (_req, res) => {
    try {
      res.json(await fetchAdminOperations(pool));
    } catch {
      res.status(500).json({ error: "Unable to load Radar overview." });
    }
  });
  return router;
}

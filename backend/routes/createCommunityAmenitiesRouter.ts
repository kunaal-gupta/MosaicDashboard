import { Router, type RequestHandler } from "express";
import type { Pool } from "pg";
import { COMMUNITY_LOCATIONS } from "../shared/communityLocations.js";
import type { CommunityAmenityService } from "../services/communityAmenities.js";
export function createCommunityAmenitiesRouter(
  pool: Pool,
  service: CommunityAmenityService,
  requireAuth: RequestHandler,
  requireSuperAdmin: RequestHandler,
) {
  const router = Router();
  router.get("/status", requireAuth, requireSuperAdmin, async (_req, res) => {
    try {
      const [sync, counts] = await Promise.all([
        pool.query(
          'SELECT last_attempt_at AS "lastAttemptAt",last_success_at AS "lastSuccessAt",last_error AS error,place_count AS "placeCount" FROM public.community_amenity_sync WHERE id=1',
        ),
        pool.query(
          `SELECT l.community_id AS id,a.category,COUNT(*)::integer AS count FROM public.community_amenity_links l JOIN public.community_amenities a ON a.id=l.amenity_id GROUP BY l.community_id,a.category`,
        ),
      ]);
      res.setHeader("Cache-Control", "no-store");
      res.json({
        ...sync.rows[0],
        running: service.isRunning(),
        progress: service.getProgress(),
        communities: COMMUNITY_LOCATIONS.map((community) => ({
          id: community.id,
          name: community.name,
          counts: Object.fromEntries(
            counts.rows
              .filter((row) => row.id === community.id)
              .map((row) => [row.category, row.count]),
          ),
        })),
      });
    } catch(error) {
      const code=error&&typeof error==='object'&&'code' in error?String(error.code):'';
      console.error('Amenity coverage status failed', {code});
      res.status(500).json({error:"Unable to load amenity coverage",code:code==='42P01'?'AMENITY_SCHEMA_NOT_READY':'AMENITY_DATABASE_ERROR',resolution:code==='42P01'?'Deploy the latest backend and run its database initialization against the hosted database.':code==='42501'?'The hosted database account lacks permission to read amenity tables. Check its database grants.':'Check the hosted backend database connection and startup logs.'});
    }
  });
  router.post("/refresh", requireAuth, requireSuperAdmin, (_req, res) => {
    if (service.isRunning())
      return void res.status(202).json({ message: "Refresh already running" });
    void service
      .refresh()
      .catch(() => console.error("Manual community amenity refresh failed"));
    res
      .status(202)
      .json({ message: "Refreshing amenities for all communities" });
  });
  router.get("/:communityId", async (req, res) => {
    const community = COMMUNITY_LOCATIONS.find(
      (item) => item.id === req.params.communityId,
    );
    const radius = Number(req.query.radius || 8000);
    if (!community) return void res.sendStatus(404);
    if (!Number.isFinite(radius) || radius < 1000 || radius > 8000)
      return void res.status(400).json({ error: "Invalid search radius" });
    try {
      const [sync, places] = await Promise.all([
        pool.query(
          "SELECT last_success_at FROM public.community_amenity_sync WHERE id=1",
        ),
        pool.query(
          `SELECT * FROM (SELECT a.id,a.name,a.category,a.address,a.lat,a.lng,a.source_url AS "sourceUrl",l.distance_m AS "distanceMeters",ROW_NUMBER() OVER(PARTITION BY a.category ORDER BY l.distance_m,a.id) AS rank,COUNT(*) OVER(PARTITION BY a.category)::integer AS "categoryTotal" FROM public.community_amenity_links l JOIN public.community_amenities a ON a.id=l.amenity_id WHERE l.community_id=$1 AND l.distance_m<=$2) x ORDER BY category,"distanceMeters" LIMIT 5001`,
          [community.id, radius],
        ),
      ]);
      res.setHeader("Cache-Control", "public, max-age=300");
      res.json({
        source: "openstreetmap",
        attribution: "© OpenStreetMap contributors",
        license: "ODbL 1.0",
        licenseUrl: "https://www.openstreetmap.org/copyright",
        lastUpdated: sync.rows[0]?.last_success_at || null,
        stale:
          !sync.rows[0]?.last_success_at ||
          Date.now() - new Date(sync.rows[0].last_success_at).getTime() >
            8 * 86400000,
        places: places.rows.slice(0, 5000),
        truncated: places.rows.length > 5000,
      });
    } catch {
      res.status(503).json({ error: "Saved amenities unavailable" });
    }
  });
  return router;
}

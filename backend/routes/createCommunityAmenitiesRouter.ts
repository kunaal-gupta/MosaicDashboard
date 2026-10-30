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
          'SELECT last_attempt_at AS "lastAttemptAt",last_success_at AS "lastSuccessAt",last_error AS error,last_updated_at AS "lastUpdatedAt",category_status AS "categoryStatus",place_count AS "placeCount" FROM public.community_amenity_sync WHERE id=1',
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
    } catch {
      res.status(500).json({ error: "Unable to load amenity coverage" });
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
          "SELECT last_success_at,last_updated_at,category_status FROM public.community_amenity_sync WHERE id=1",
        ),
        pool.query(
          `SELECT * FROM (SELECT a.id,a.name,a.category,a.address,a.lat,a.lng,a.source_url AS "sourceUrl",l.distance_m AS "distanceMeters",ROW_NUMBER() OVER(PARTITION BY a.category ORDER BY l.distance_m,a.id) AS rank,COUNT(*) OVER(PARTITION BY a.category)::integer AS "categoryTotal" FROM public.community_amenity_links l JOIN public.community_amenities a ON a.id=l.amenity_id WHERE l.community_id=$1 AND l.distance_m<=$2) x WHERE rank<=50 ORDER BY category,"distanceMeters"`,
          [community.id, radius],
        ),
      ]);
      res.setHeader("Cache-Control", "public, max-age=300");
      res.json({
        source: "openstreetmap",
        attribution: "© OpenStreetMap contributors",
        license: "ODbL 1.0",
        licenseUrl: "https://www.openstreetmap.org/copyright",
        lastUpdated:
          sync.rows[0]?.last_updated_at ||
          sync.rows[0]?.last_success_at ||
          null,
        categoryStatus: sync.rows[0]?.category_status || {},
        lastCompleteRefresh: sync.rows[0]?.last_success_at || null,
        stale:
          (!sync.rows[0]?.last_updated_at && !sync.rows[0]?.last_success_at) ||
          Date.now() -
            new Date(
              sync.rows[0].last_updated_at || sync.rows[0].last_success_at,
            ).getTime() >
            8 * 86400000,
        places: places.rows,
      });
    } catch {
      res.status(503).json({ error: "Saved amenities unavailable" });
    }
  });
  return router;
}

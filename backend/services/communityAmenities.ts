import type { Pool } from "pg";
import { COMMUNITY_LOCATIONS } from "../shared/communityLocations.js";
import { distanceMeters, validMapPoint } from "../shared/communityMap.js";
export const AMENITY_SCHEMA = `
CREATE TABLE IF NOT EXISTS public.community_amenities(id TEXT PRIMARY KEY,name TEXT NOT NULL,category TEXT NOT NULL CHECK(category IN ('school','restaurant','mall','hospital','recreation')),address TEXT NOT NULL,lat DOUBLE PRECISION NOT NULL,lng DOUBLE PRECISION NOT NULL,source_url TEXT NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.community_amenity_links(community_id TEXT NOT NULL,amenity_id TEXT NOT NULL REFERENCES public.community_amenities(id) ON DELETE CASCADE,distance_m DOUBLE PRECISION NOT NULL,PRIMARY KEY(community_id,amenity_id));
CREATE INDEX IF NOT EXISTS idx_community_amenities_distance ON public.community_amenity_links(community_id,distance_m);
CREATE TABLE IF NOT EXISTS public.community_amenity_sync(id SMALLINT PRIMARY KEY CHECK(id=1),last_attempt_at TIMESTAMPTZ,last_success_at TIMESTAMPTZ,last_error TEXT,place_count INTEGER NOT NULL DEFAULT 0);
INSERT INTO public.community_amenity_sync(id) VALUES(1) ON CONFLICT DO NOTHING;`;
export type Amenity = {
  id: string;
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  source_url: string;
};
export function parseAmenities(payload: unknown): Amenity[] {
  const data = payload as { elements?: unknown[]; remark?: string };
  if (!data || !Array.isArray(data.elements) || data.remark)
    throw new Error("OpenStreetMap returned an incomplete response");
  const places = new Map<string, Amenity>();
  const seen = new Set<string>();
  for (const raw of data.elements) {
    const item = raw as {
      type?: string;
      id?: number;
      lat?: number;
      lon?: number;
      center?: { lat: number; lon: number };
      tags?: Record<string, string>;
    };
    const tags = item.tags || {};
    const point = validMapPoint(
      item.lat ?? item.center?.lat,
      item.lon ?? item.center?.lon,
    );
    const name = (tags.name || tags["name:en"] || "").trim();
    const category =
      tags.amenity === "school"
        ? "school"
        : tags.amenity === "restaurant"
          ? "restaurant"
          : tags.amenity === "hospital"
            ? "hospital"
            : tags.shop === "mall"
              ? "mall"
              : tags.amenity === "community_centre" ||
                  [
                    "sports_centre",
                    "recreation_ground",
                    "swimming_pool",
                  ].includes(tags.leisure)
                ? "recreation"
                : null;
    if (
      !point ||
      !name ||
      !category ||
      !["node", "way", "relation"].includes(item.type || "") ||
      !Number.isSafeInteger(item.id) ||
      !COMMUNITY_LOCATIONS.some(
        (community) => distanceMeters(community, point) <= 8000,
      )
    )
      continue;
    const key = `${category}:${name.toLowerCase()}:${point.lat.toFixed(4)}:${point.lng.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const id = `osm:${item.type}:${item.id}`;
    places.set(id, {
      id,
      name: name.slice(0, 500),
      category,
      address: [
        [tags["addr:housenumber"], tags["addr:street"]]
          .filter(Boolean)
          .join(" "),
        tags["addr:city"],
        tags["addr:postcode"],
      ]
        .filter(Boolean)
        .join(", ")
        .slice(0, 1000),
      ...point,
      source_url: `https://www.openstreetmap.org/${item.type}/${item.id}`,
    });
  }
  return [...places.values()];
}
export function amenityQuery() {
  const points = COMMUNITY_LOCATIONS;
  const south = Math.min(...points.map((p) => p.lat)) - 0.075,
    north = Math.max(...points.map((p) => p.lat)) + 0.075,
    west = Math.min(...points.map((p) => p.lng)) - 0.13,
    east = Math.max(...points.map((p) => p.lng)) + 0.13;
  const box = `${south},${west},${north},${east}`;
  return `[out:json][timeout:90][maxsize:33554432];(nwr["amenity"~"^(school|restaurant|hospital|community_centre)$"](${box});nwr["shop"="mall"](${box});nwr["leisure"~"^(sports_centre|recreation_ground|swimming_pool)$"](${box}););out center tags;`;
}
export class CommunityAmenityService {
  private running = false;
  constructor(
    private pool: Pool,
    private fetcher: typeof fetch = fetch,
  ) {}
  isRunning() {
    return this.running;
  }
  async refresh() {
    if (this.running) return;
    this.running = true;
    const client = await this.pool.connect().catch((error) => {
      this.running = false;
      throw error;
    });
    let locked = false;
    try {
      locked = (
        await client.query("SELECT pg_try_advisory_lock(74012291) AS locked")
      ).rows[0].locked;
      if (!locked) return;
      await client.query(
        "UPDATE public.community_amenity_sync SET last_attempt_at=now(),last_error=NULL WHERE id=1",
      );
      const response = await this.fetcher(
        "https://overpass-api.de/api/interpreter",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "RadarCommunityAmenities/1.0 (+https://radarre.tech)",
          },
          body: new URLSearchParams({ data: amenityQuery() }),
          signal: AbortSignal.timeout(100_000),
        },
      );
      if (!response.ok)
        throw new Error(
          `OpenStreetMap import failed (HTTP ${response.status})`,
        );
      if (!response.body) throw new Error("OpenStreetMap returned no data");
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let bytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > 32 * 1024 * 1024) {
          await reader.cancel();
          throw new Error("OpenStreetMap import exceeded the size limit");
        }
        chunks.push(value);
      }
      const places = parseAmenities(
        JSON.parse(Buffer.concat(chunks).toString("utf8")),
      );
      if (!places.length)
        throw new Error(
          "No usable amenities returned; existing saved places retained",
        );
      const links = places.flatMap((place) =>
        COMMUNITY_LOCATIONS.flatMap((community) => {
          const distance = distanceMeters(community, place);
          return distance <= 8000
            ? [
                {
                  community_id: community.id,
                  amenity_id: place.id,
                  distance_m: distance,
                },
              ]
            : [];
        }),
      );
      await client.query("BEGIN");
      try {
        await client.query("DELETE FROM public.community_amenity_links");
        await client.query("DELETE FROM public.community_amenities");
        await client.query(
          `INSERT INTO public.community_amenities(id,name,category,address,lat,lng,source_url) SELECT id,name,category,address,lat,lng,source_url FROM jsonb_to_recordset($1::jsonb) AS x(id TEXT,name TEXT,category TEXT,address TEXT,lat DOUBLE PRECISION,lng DOUBLE PRECISION,source_url TEXT)`,
          [JSON.stringify(places)],
        );
        await client.query(
          `INSERT INTO public.community_amenity_links SELECT community_id,amenity_id,distance_m FROM jsonb_to_recordset($1::jsonb) AS x(community_id TEXT,amenity_id TEXT,distance_m DOUBLE PRECISION)`,
          [JSON.stringify(links)],
        );
        await client.query(
          "UPDATE public.community_amenity_sync SET last_success_at=now(),last_error=NULL,place_count=$1 WHERE id=1",
          [places.length],
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    } catch (error) {
      if (locked)
        await client.query(
          "UPDATE public.community_amenity_sync SET last_error=$1 WHERE id=1",
          [
            (error instanceof Error
              ? error.message
              : "Amenity import failed"
            ).slice(0, 500),
          ],
        );
      throw error;
    } finally {
      try {
        if (locked) await client.query("SELECT pg_advisory_unlock(74012291)");
      } finally {
        client.release();
        this.running = false;
      }
    }
  }
  start() {
    const tick = async () => {
      try {
        const { rows } = await this.pool.query(
          "SELECT last_success_at,last_attempt_at FROM public.community_amenity_sync WHERE id=1",
        );
        const row = rows[0];
        if (
          !row?.last_success_at ||
          Date.now() - new Date(row.last_success_at).getTime() > 7 * 86400000
        ) {
          if (
            !row?.last_attempt_at ||
            Date.now() - new Date(row.last_attempt_at).getTime() > 3600000
          )
            await this.refresh();
        }
      } catch {
        console.error(
          "Community amenity refresh failed; see admin overview for import status",
        );
      }
    };
    void tick();
    const timer = setInterval(tick, 3600000);
    timer.unref();
    return () => clearInterval(timer);
  }
}

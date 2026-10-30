import type { Pool } from "pg";
import { COMMUNITY_LOCATIONS } from "../shared/communityLocations.js";
import { distanceMeters, validMapPoint } from "../shared/communityMap.js";
export const AMENITY_SCHEMA = `
CREATE TABLE IF NOT EXISTS public.community_amenities(id TEXT PRIMARY KEY,name TEXT NOT NULL,category TEXT NOT NULL CHECK(category IN ('school','restaurant','mall','hospital','recreation')),address TEXT NOT NULL,lat DOUBLE PRECISION NOT NULL,lng DOUBLE PRECISION NOT NULL,source_url TEXT NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.community_amenity_links(community_id TEXT NOT NULL,amenity_id TEXT NOT NULL REFERENCES public.community_amenities(id) ON DELETE CASCADE,distance_m DOUBLE PRECISION NOT NULL,PRIMARY KEY(community_id,amenity_id));
CREATE INDEX IF NOT EXISTS idx_community_amenities_distance ON public.community_amenity_links(community_id,distance_m);
CREATE TABLE IF NOT EXISTS public.community_amenity_sync(id SMALLINT PRIMARY KEY CHECK(id=1),last_attempt_at TIMESTAMPTZ,last_success_at TIMESTAMPTZ,last_error TEXT,place_count INTEGER NOT NULL DEFAULT 0);
ALTER TABLE public.community_amenity_sync ADD COLUMN IF NOT EXISTS last_updated_at TIMESTAMPTZ;
ALTER TABLE public.community_amenity_sync ADD COLUMN IF NOT EXISTS category_status JSONB NOT NULL DEFAULT '{}';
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
  if (data?.remark)
    throw new Error(
      `OpenStreetMap incomplete response: ${String(data.remark)
        .replace(/<[^>]*>/g, "")
        .replace(/\s+/g, " ")
        .slice(0, 350)}`,
    );
  if (!data || !Array.isArray(data.elements))
    throw new Error("OpenStreetMap returned invalid data (missing elements)");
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
export const AMENITY_BATCHES = [
  { key: "school", label: "Schools", filter: '["amenity"="school"]' },
  {
    key: "restaurant",
    label: "Restaurants",
    filter: '["amenity"="restaurant"]',
  },
  { key: "mall", label: "Malls", filter: '["shop"="mall"]' },
  { key: "hospital", label: "Hospitals", filter: '["amenity"="hospital"]' },
  {
    key: "recreation",
    label: "Recreation centres",
    filter: '["amenity"="community_centre"]',
    extra: '["leisure"~"^(sports_centre|recreation_ground|swimming_pool)$"]',
  },
] as const;
type Box = [number, number, number, number];
const regionBox = (): Box => [
  Math.min(...COMMUNITY_LOCATIONS.map((p) => p.lat)) - 0.075,
  Math.min(...COMMUNITY_LOCATIONS.map((p) => p.lng)) - 0.13,
  Math.max(...COMMUNITY_LOCATIONS.map((p) => p.lat)) + 0.075,
  Math.max(...COMMUNITY_LOCATIONS.map((p) => p.lng)) + 0.13,
];
export function amenityQuery(category?: string, box: Box = regionBox()) {
  const batches = category
    ? AMENITY_BATCHES.filter((batch) => batch.key === category)
    : AMENITY_BATCHES;
  const selections = batches
    .flatMap((batch) => [
      batch.filter,
      ...("extra" in batch ? [batch.extra] : []),
    ])
    .map((filter) => `nwr${filter}(${box.join(",")});`)
    .join("");
  return `[out:json][timeout:45][maxsize:134217728];(${selections});out center tags;`;
}
export type AmenityProgress = {
  completed: number;
  total: number;
  current: string;
};
export async function fetchAmenityBatches(
  fetcher: typeof fetch = fetch,
  onProgress: (progress: AmenityProgress) => void = () => {},
  wait: (ms: number) => Promise<void> = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms)),
  onBatch?: (
    category: string,
    places: Amenity[] | null,
    error?: string,
  ) => Promise<void>,
) {
  const deadline = Date.now() + 10 * 60000;
  const collected = new Map<string, Amenity>();
  const read = async (
    category: string,
    box: Box,
    endpoint: string,
  ): Promise<Amenity[]> => {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "RadarCommunityAmenities/1.0 (+https://radarre.tech)",
      },
      body: new URLSearchParams({ data: amenityQuery(category, box) }),
      signal: AbortSignal.timeout(55_000),
    });
    if (!response.ok)
      throw new Error(`OpenStreetMap import failed (HTTP ${response.status})`);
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
        throw new Error("OpenStreetMap query exceeded the size limit");
      }
      chunks.push(value);
    }
    let payload: unknown;
    try {
      payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      throw new Error("OpenStreetMap returned invalid JSON");
    }
    return parseAmenities(payload).filter(
      (place) => place.category === category,
    );
  };
  const load = async (
    category: string,
    box: Box,
    depth = 0,
  ): Promise<Amenity[]> => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (Date.now() > deadline)
        throw new Error(
          "Amenity import exceeded its time limit; retry the refresh later",
        );
      try {
        return await read(
          category,
          box,
          attempt === 0
            ? "https://overpass-api.de/api/interpreter"
            : "https://overpass.kumi.systems/api/interpreter",
        );
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        if (attempt === 0 && !/HTTP (400|401|403|404)/.test(message)) {
          await wait(1000);
          continue;
        }
        break;
      }
    }
    const message =
      lastError instanceof Error ? lastError.message : String(lastError);
    if (
      depth < 1 &&
      /timed? ?out|timeout|memory|size limit|HTTP (502|504)/i.test(message)
    ) {
      const [south, west, north, east] = box,
        lat = (south + north) / 2,
        lng = (west + east) / 2;
      const results: Amenity[] = [];
      for (const tile of [
        [south, west, lat, lng],
        [south, lng, lat, east],
        [lat, west, north, lng],
        [lat, lng, north, east],
      ] as Box[]) {
        await wait(1000);
        results.push(...(await load(category, tile, depth + 1)));
      }
      return results;
    }
    throw new Error(message);
  };
  for (let index = 0; index < AMENITY_BATCHES.length; index++) {
    const batch = AMENITY_BATCHES[index];
    onProgress({
      completed: index,
      total: AMENITY_BATCHES.length,
      current: batch.label,
    });
    try {
      const places = await load(batch.key, regionBox());
      if (onBatch) await onBatch(batch.key, places);
      for (const place of places) collected.set(place.id, place);
    } catch (error) {
      const message = `${batch.label}: ${error instanceof Error ? error.message : "Import failed"}`;
      if (onBatch) await onBatch(batch.key, null, message);
      else throw new Error(message);
    }
    onProgress({
      completed: index + 1,
      total: AMENITY_BATCHES.length,
      current: batch.label,
    });
    if (index < AMENITY_BATCHES.length - 1) await wait(1000);
  }
  return [...collected.values()];
}
export class CommunityAmenityService {
  private running = false;
  private progress: AmenityProgress = {
    completed: 0,
    total: 5,
    current: "Waiting",
  };
  getProgress() {
    return this.progress;
  }
  constructor(
    private pool: Pool,
    private fetcher: typeof fetch = fetch,
    private wait?: (ms: number) => Promise<void>,
  ) {}
  isRunning() {
    return this.running;
  }
  async refresh() {
    if (this.running) return;
    this.running = true;
    this.progress = { completed: 0, total: 5, current: "Starting" };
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
      const failures: string[] = [];
      let completed = 0;
      await fetchAmenityBatches(
        this.fetcher,
        (progress) => {
          this.progress = progress;
        },
        this.wait,
        async (category, places, error) => {
          if (!places) {
            failures.push(error || `${category} import failed`);
            await client.query(
              `UPDATE public.community_amenity_sync SET category_status=jsonb_set(category_status,ARRAY[$1::text],COALESCE(category_status->$1,'{}'::jsonb)||jsonb_build_object('error',$2::text,'lastAttemptAt',now())) WHERE id=1`,
              [category, error],
            );
            return;
          }
          // An unexpectedly empty response must never erase an existing useful category.
          const previous = await client.query(
            "SELECT COUNT(*)::integer AS count FROM public.community_amenities WHERE category=$1",
            [category],
          );
          if (!places.length && previous.rows[0].count > 0)
            throw new Error(
              "No usable points returned; existing category retained",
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
            await client.query(
              "DELETE FROM public.community_amenities WHERE category=$1 OR id=ANY($2::text[])",
              [category, places.map((place) => place.id)],
            );
            await client.query(
              `INSERT INTO public.community_amenities(id,name,category,address,lat,lng,source_url) SELECT id,name,category,address,lat,lng,source_url FROM jsonb_to_recordset($1::jsonb) AS x(id TEXT,name TEXT,category TEXT,address TEXT,lat DOUBLE PRECISION,lng DOUBLE PRECISION,source_url TEXT)`,
              [JSON.stringify(places)],
            );
            await client.query(
              `INSERT INTO public.community_amenity_links SELECT community_id,amenity_id,distance_m FROM jsonb_to_recordset($1::jsonb) AS x(community_id TEXT,amenity_id TEXT,distance_m DOUBLE PRECISION)`,
              [JSON.stringify(links)],
            );
            await client.query(
              `UPDATE public.community_amenity_sync SET last_updated_at=now(),place_count=(SELECT COUNT(*) FROM public.community_amenities),category_status=jsonb_set(category_status,ARRAY[$1::text],jsonb_build_object('lastSuccessAt',now(),'lastAttemptAt',now(),'count',$2::integer,'error',NULL)) WHERE id=1`,
              [category, places.length],
            );
            await client.query("COMMIT");
            completed++;
          } catch (error) {
            await client.query("ROLLBACK");
            throw error;
          }
        },
      );
      if (failures.length)
        throw new Error(
          `Saved ${completed}/5 categories. ${failures.join(" · ")}`,
        );
      await client.query(
        "UPDATE public.community_amenity_sync SET last_success_at=now(),last_error=NULL WHERE id=1",
      );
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
          "SELECT last_success_at,last_attempt_at,last_error FROM public.community_amenity_sync WHERE id=1",
        );
        const row = rows[0];
        if (
          row?.last_error ||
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

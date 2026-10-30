import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import express from "express";
import {
  AMENITY_SCHEMA,
  CommunityAmenityService,
  parseAmenities,
  amenityQuery,
  fetchAmenityBatches,
} from "../services/communityAmenities.js";
import { createCommunityAmenitiesRouter } from "../routes/createCommunityAmenitiesRouter.js";
import { COMMUNITY_LOCATIONS } from "../shared/communityLocations.js";
const base = COMMUNITY_LOCATIONS[0];
const fixture = {
  elements: [
    {
      type: "node",
      id: 1,
      lat: base.lat,
      lon: base.lng,
      tags: { name: "Test school", amenity: "school" },
    },
    {
      type: "way",
      id: 2,
      center: { lat: base.lat + 0.001, lon: base.lng },
      tags: { name: "Test hospital", amenity: "hospital" },
    },
    {
      type: "node",
      id: 3,
      lat: base.lat,
      lon: base.lng + 0.001,
      tags: { name: "Test restaurant", amenity: "restaurant" },
    },
    {
      type: "way",
      id: 4,
      center: { lat: base.lat, lon: base.lng },
      tags: { name: "Test mall", shop: "mall" },
    },
    {
      type: "node",
      id: 5,
      lat: base.lat + 0.001,
      lon: base.lng,
      tags: { name: "Test recreation", amenity: "community_centre" },
    },
    {
      type: "node",
      id: 6,
      lat: 0,
      lon: 0,
      tags: { name: "Invalid location", amenity: "school" },
    },
    {
      type: "node",
      id: 7,
      lat: base.lat,
      lon: base.lng,
      tags: { name: "Test school", amenity: "school" },
    },
  ],
};
test("OSM normalization recognizes all five categories, geometry centres and duplicate points", () => {
  const points = parseAmenities(fixture);
  assert.equal(points.length, 5);
  assert.equal(new Set(points.map((item) => item.category)).size, 5);
  assert(
    points.every((item) =>
      item.source_url.startsWith("https://www.openstreetmap.org/"),
    ),
  );
  assert.throws(() =>
    parseAmenities({ elements: [], remark: "query timeout" }),
  );
  assert(amenityQuery().includes("hospital"));
});
const url = process.env.ADMIN_NOTIFICATION_TEST_DATABASE_URL;
test(
  "saved amenities cover catalogue communities and retain the last good snapshot on failure",
  { skip: !url },
  async () => {
    const admin = new Pool({ connectionString: url });
    const database = `amenities_${randomUUID().replaceAll("-", "")}`;
    await admin.query(`CREATE DATABASE "${database}"`);
    const config = new URL(url!);
    config.pathname = `/${database}`;
    const db = new Pool({ connectionString: config.toString() });
    let server: import("node:http").Server | undefined;
    try {
      await db.query(AMENITY_SCHEMA);
      await db.query(AMENITY_SCHEMA);
      let fail = false;
      const service = new CommunityAmenityService(db, (async () =>
        fail
          ? new Response("Unavailable", { status: 503 })
          : Response.json(fixture)) as typeof fetch);
      await service.refresh();
      assert.equal(service.isRunning(), false);
      assert.equal(
        (
          await db.query(
            "SELECT COUNT(*)::integer AS count FROM public.community_amenities",
          )
        ).rows[0].count,
        5,
      );
      const first = (
        await db.query(
          "SELECT last_success_at FROM public.community_amenity_sync",
        )
      ).rows[0].last_success_at;
      const app = express();
      const auth: express.RequestHandler = (req, res, next) =>
        req.header("x-role") ? next() : void res.sendStatus(401);
      const superadmin: express.RequestHandler = (req, res, next) =>
        req.header("x-role") === "SuperAdmin"
          ? next()
          : void res.sendStatus(403);
      app.use(
        "/amenities",
        createCommunityAmenitiesRouter(db, service, auth, superadmin),
      );
      server = app.listen(0, "127.0.0.1");
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const port = (server.address() as import("node:net").AddressInfo).port;
      const api = (path: string, role = "", method = "GET") =>
        fetch(`http://127.0.0.1:${port}/amenities${path}`, {
          method,
          headers: role ? { "x-role": role } : {},
        });
      const saved = await (await api("/keswick?radius=3000")).json();
      assert.equal(saved.places.length, 5);
      assert.equal(saved.source, "openstreetmap");
      assert.equal(saved.license, "ODbL 1.0");
      assert(saved.lastUpdated);
      assert.equal(saved.stale, false);
      assert.equal((await api("/unknown")).status, 404);
      assert.equal((await api("/keswick?radius=100000")).status, 400);
      assert.equal((await api("/status")).status, 401);
      assert.equal((await api("/status", "Agent")).status, 403);
      assert.equal((await api("/refresh", "Agent", "POST")).status, 403);
      const status = await (await api("/status", "SuperAdmin")).json();
      assert.equal(status.communities.length, COMMUNITY_LOCATIONS.length);
      assert.equal(
        status.communities.find((c: { id: string }) => c.id === "keswick")
          .counts.school,
        1,
      );
      fail = true;
      await assert.rejects(service.refresh());
      assert.equal(service.isRunning(), false);
      assert.equal(
        (
          await db.query(
            "SELECT COUNT(*)::integer AS count FROM public.community_amenities",
          )
        ).rows[0].count,
        5,
      );
      const after = (
        await db.query("SELECT * FROM public.community_amenity_sync")
      ).rows[0];
      assert.equal(
        new Date(after.last_success_at).toISOString(),
        new Date(first).toISOString(),
      );
      assert(after.last_error.includes("503"));
      assert.equal((await (await api("/keswick")).json()).places.length, 5);
      await db.query(
        `INSERT INTO public.community_amenities(id,name,category,address,lat,lng,source_url) SELECT 'extra-'||n,'School '||n,'school','',53.42,-113.64,'https://www.openstreetmap.org/' FROM generate_series(1,60)n`,
      );
      await db.query(
        `INSERT INTO public.community_amenity_links SELECT 'keswick','extra-'||n,100+n FROM generate_series(1,60)n`,
      );
      const allNearby = await (await api("/keswick?radius=3000")).json();
      assert.equal(
        allNearby.places.filter(
          (place: { category: string }) => place.category === "school",
        ).length,
        61,
      );
      assert.equal(allNearby.truncated, false);
    } finally {
      if (server)
        await new Promise<void>((resolve) => server!.close(() => resolve()));
      await db.end();
      await admin.query(`DROP DATABASE "${database}"`);
      await admin.end();
    }
  },
);

test("Overpass resource remarks split an oversized category into smaller queries and deduplicate tile results", async () => {
  const queries: string[] = [];
  const progress: string[] = [];
  let schoolCalls = 0;
  const fetcher = (async (_url: unknown, options?: RequestInit) => {
    const query = new URLSearchParams(String(options?.body)).get("data") || "";
    queries.push(query);
    if (query.includes('["amenity"="school"]') && ++schoolCalls <= 2)
      return Response.json({
        elements: [],
        remark: "runtime error: Query timed out after 45 seconds",
      });
    return Response.json(fixture);
  }) as typeof fetch;
  const places = await fetchAmenityBatches(
    fetcher,
    (value) => progress.push(`${value.completed}:${value.current}`),
    async () => {},
  );
  assert.equal(places.length, 5);
  assert.equal(schoolCalls, 6);
  assert.equal(queries.length, 10);
  assert(queries.every((query) => query.includes("maxsize:134217728")));
  assert(
    !queries.some(
      (query) =>
        query.includes('["amenity"="school"]') &&
        query.includes('["amenity"="hospital"]'),
    ),
  );
  assert.equal(progress.at(-1), "5:Recreation centres");
});
test("Overpass errors retain their category and actual diagnostic detail", async () => {
  const fetcher = (async () =>
    Response.json({
      elements: [],
      remark: "runtime error: out of memory",
    })) as typeof fetch;
  await assert.rejects(
    fetchAmenityBatches(
      fetcher,
      () => {},
      async () => {},
    ),
    /Schools: OpenStreetMap incomplete response: runtime error: out of memory/,
  );
});

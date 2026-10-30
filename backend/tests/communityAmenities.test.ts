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
      let hospitalFailure = false;
      const service = new CommunityAmenityService(
        db,
        (async (_url: unknown, options?: RequestInit) => {
          const query =
            new URLSearchParams(String(options?.body)).get("data") || "";
          return fail
            ? new Response("Unavailable", { status: 503 })
            : hospitalFailure && query.includes('["amenity"="hospital"]')
              ? new Response("Bad gateway", { status: 502 })
              : Response.json(fixture);
        }) as typeof fetch,
        async () => {},
      );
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
      // A first-ever import must publish completed categories even when hospitals fail.
      await db.query("DELETE FROM public.community_amenities");
      await db.query(
        "UPDATE public.community_amenity_sync SET last_success_at=NULL,last_updated_at=NULL,category_status='{}',place_count=0",
      );
      fail = false;
      hospitalFailure = true;
      await assert.rejects(service.refresh(), /Saved 4\/5 categories/);
      const partial = await (await api("/keswick")).json();
      assert.equal(partial.places.length, 4);
      assert(partial.lastUpdated);
      assert.equal(partial.lastCompleteRefresh, null);
      assert(partial.categoryStatus.school.lastSuccessAt);
      assert(partial.categoryStatus.hospital.error.includes("502"));
      assert(
        partial.places.some(
          (place: { category: string }) => place.category === "recreation",
        ),
      );
      const partialStatus = await (await api("/status", "SuperAdmin")).json();
      assert.equal(partialStatus.placeCount, 4);
      hospitalFailure = false;
      await service.refresh();
      const recovered = await (await api("/keswick")).json();
      assert.equal(recovered.places.length, 5);
      assert(recovered.lastCompleteRefresh);
      assert.equal(recovered.categoryStatus.hospital.error, null);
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

test("a transient gateway error retries through the secondary Overpass endpoint", async () => {
  const urls: string[] = [];
  const fetcher = (async (url: unknown, options?: RequestInit) => {
    const query = new URLSearchParams(String(options?.body)).get("data") || "";
    urls.push(String(url));
    if (
      String(url).includes("overpass-api.de") &&
      query.includes('["amenity"="hospital"]')
    )
      return new Response("Bad gateway", { status: 502 });
    return Response.json(fixture);
  }) as typeof fetch;
  assert.equal(
    (
      await fetchAmenityBatches(
        fetcher,
        () => {},
        async () => {},
      )
    ).length,
    5,
  );
  assert(urls.some((url) => url.includes("overpass.kumi.systems")));
});

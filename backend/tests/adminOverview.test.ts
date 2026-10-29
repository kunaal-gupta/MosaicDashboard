import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import express from "express";
import { createAdminOverviewRouter } from "../routes/createAdminOverviewRouter.js";
const url = process.env.ADMIN_NOTIFICATION_TEST_DATABASE_URL;
test(
  "Radar overview counts, integration health, full activity and permissions",
  { skip: !url },
  async () => {
    const admin = new Pool({ connectionString: url });
    const name = `radar_overview_${randomUUID().replaceAll("-", "")}`;
    await admin.query(`CREATE DATABASE "${name}"`);
    const config = new URL(url!);
    config.pathname = `/${name}`;
    const db = new Pool({ connectionString: config.toString() });
    let server: ReturnType<typeof express.application.listen> | undefined;
    try {
      await db.query(`
      CREATE TABLE users(userid TEXT PRIMARY KEY,full_name TEXT,email TEXT,access_role TEXT,status TEXT,last_active TIMESTAMPTZ);
      CREATE TABLE auth_sessions(user_id TEXT,last_seen_at TIMESTAMPTZ,logout_at TIMESTAMPTZ,revoked_at TIMESTAMPTZ,expires_at TIMESTAMPTZ);
      CREATE TABLE properties(property_id TEXT PRIMARY KEY,property_builder TEXT,is_our_inventory BOOLEAN,is_hidden BOOLEAN);
      CREATE TABLE transactions(transaction_id INTEGER,property_id TEXT,status TEXT,updated_on TIMESTAMPTZ);
      CREATE TABLE inventory_inquiries(submitted_at TIMESTAMPTZ);
      CREATE TABLE access_requests(status TEXT,created_at TIMESTAMPTZ);
      CREATE TABLE floor_plans(floor_plan_url TEXT,floor_plan_pdf_path TEXT,tour_3d_url TEXT);
      CREATE TABLE agencies(id TEXT);
      CREATE TABLE buildbase_sync_events(event_type TEXT,event_status TEXT,created_at TIMESTAMP,details JSONB);
      CREATE TABLE buildbase_sync_batches(applied_at TIMESTAMP,rolled_back_at TIMESTAMP,summary JSONB);
      CREATE TABLE buildbase_sync_schedule(enabled BOOLEAN,run_at_time TEXT,timezone TEXT,last_run_at TIMESTAMP,last_status TEXT,last_error TEXT,updated_at TIMESTAMP);
      CREATE TABLE nhe_api_call_logs(call_id TEXT,requested_at TIMESTAMPTZ,status_code INTEGER,response_count INTEGER,duration_ms INTEGER,error_message TEXT);
      CREATE TABLE buildbase_inventory_export(id TEXT);
      INSERT INTO users VALUES ('online','Online Admin','admin@example.test','SuperAdmin','Active',now()),('older','Older Agent','agent@example.test','Agent','Active',now()-interval '40 days'),('disabled','Disabled Admin','disabled@example.test','SuperAdmin','Inactive',now()-interval '2 days'),('never','Never Used','never@example.test','Agent','Active',null);
      INSERT INTO auth_sessions VALUES ('online',now(),null,null,now()+interval '1 hour'),('older',now()-interval '35 days',now()-interval '35 days',null,now()-interval '30 days');
      INSERT INTO properties VALUES ('active','Rohit Homes',true,false),('pending','Rohit Homes',true,false),('sold','Happy Planet Homes',true,false),('hidden','Rohit Homes',true,true),('unknown',null,true,false),('external','Other',false,false);
      INSERT INTO transactions VALUES (1,'active','Sold',now()-interval '1 day'),(2,'active','Active',now()),(3,'pending','Conditional',now()),(4,'sold','Sold',now()-interval '200 days'),(5,'hidden','Active',now()),(6,'external','Active',now());
      INSERT INTO inventory_inquiries VALUES (now()),(now()-interval '10 days');
      INSERT INTO access_requests VALUES ('Pending',now()),('Approved',now()-interval '10 days');
      INSERT INTO floor_plans VALUES ('https://example.test/plan',null,'https://example.test/tour'),(null,'/uploads/plan.pdf',null);
      INSERT INTO agencies VALUES ('agency');
      INSERT INTO buildbase_sync_events VALUES ('Apply','Completed',now()-interval '2 days','{}'),('Apply','Failed',now()-interval '1 hour','{"error":"Sync failed"}'),('Preview','Completed',now(),'{}');
      INSERT INTO buildbase_sync_batches VALUES (now()-interval '2 days',null,'{"receivedRows":10,"processedRows":8,"propertiesInserted":2,"propertiesUpdated":6,"skippedRows":2,"changes":[{"private":"large change log"}]}');
      INSERT INTO buildbase_sync_schedule VALUES (true,'02:00','America/Edmonton',now()-interval '1 hour','Failed','Sync failed',now());
      INSERT INTO nhe_api_call_logs VALUES ('success',now()-interval '2 days',200,3,250,null),('failed',now(),500,null,20,'Export failed');
      INSERT INTO buildbase_inventory_export VALUES ('a'),('b'),('c');
    `);
      const app = express();
      app.use(
        "/overview",
        createAdminOverviewRouter(
          db,
          (req, res, next) =>
            req.header("x-role") ? next() : void res.sendStatus(401),
          (req, res, next) =>
            req.header("x-role") === "SuperAdmin"
              ? next()
              : void res.sendStatus(403),
        ),
      );
      server = app.listen(0, "127.0.0.1");
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const port = (server.address() as import("node:net").AddressInfo).port;
      const get = (path: string, role = "SuperAdmin") =>
        fetch(`http://127.0.0.1:${port}/overview${path}`, {
          headers: { "x-role": role },
        });
      assert.equal((await get("/details", "Agent")).status, 403);
      assert.equal((await get("/details", "")).status, 401);
      const response = await get("");
      assert.equal(response.headers.get("cache-control"), "no-store");
      const presence = await response.json();
      assert.deepEqual(
        presence.people.map((p: { id: string }) => p.id),
        ["online", "older"],
      );
      assert.equal(presence.people[1].isActive, false);
      assert(!JSON.stringify(presence).includes("@"));
      const data = await (await get("/details")).json();
      assert.deepEqual(data.errors, {});
      const overall = data.inventory.find(
        (row: { overall: number }) => row.overall === 1,
      );
      assert.deepEqual(
        [
          overall.total,
          overall.active,
          overall.pending,
          overall.sold,
          overall.other,
          overall.hidden,
        ],
        [4, 1, 1, 1, 1, 1],
      );
      assert.equal(
        data.inventory.find(
          (row: { builder: string; overall: number }) =>
            row.builder === "Rohit Homes" && !row.overall,
        ).total,
        2,
      );
      assert.equal(data.buildbase.lastSync.status, "Failed");
      assert(data.buildbase.lastSuccess.at);
      assert.equal(data.buildbase.lastEvent.type, "Preview");
      assert.equal(data.buildbase.schedule.timezone, "America/Edmonton");
      assert.equal(data.buildbase.lastBatch.summary.added, 2);
      assert(!JSON.stringify(data.buildbase).includes("private"));
      assert.equal(data.nhe.lastCall.status, 500);
      assert.equal(data.nhe.lastSuccess.count, 3);
      assert.equal(data.nhe.calls24h, 1);
      assert.equal(data.nhe.errors24h, 1);
      assert.equal(data.nhe.exportRows, 3);
      assert.equal(data.admins.length, 2);
      assert(
        data.admins.some(
          (u: { id: string; isActive: boolean }) =>
            u.id === "disabled" && !u.isActive,
        ),
      );
      assert.equal(data.insights.users, 4);
      assert.equal(data.insights.pendingAccess, 1);
      assert.equal(data.insights.inquiries7d, 1);
      assert.equal(data.insights.modelsWithPdf, 2);
      assert.equal(data.insights.modelsWithTour, 1);
      assert.equal(typeof data.configuration.buildbase, "boolean");
      assert.equal(typeof data.configuration.nhe, "boolean");
      await db.query("DROP TABLE nhe_api_call_logs");
      const partial = await (await get("/details")).json();
      assert(partial.errors.nhe);
      assert.equal(partial.nhe, null);
      assert.equal(
        partial.inventory.find((row: { overall: number }) => row.overall === 1)
          .total,
        4,
      );
    } finally {
      if (server)
        await new Promise<void>((resolve, reject) =>
          server!.close((error) => (error ? reject(error) : resolve())),
        );
      await db.end();
      await admin.query(`DROP DATABASE "${name}"`);
      await admin.end();
    }
  },
);

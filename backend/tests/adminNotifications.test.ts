import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import express from "express";
import { ADMIN_NOTIFICATION_SCHEMA } from "../services/adminNotificationSchema.js";
import {
  createAdminNotifications,
  type AdminMail,
} from "../services/adminNotificationService.js";
import { createAdminNotificationsRouter } from "../routes/createAdminNotificationsRouter.js";
import { createAdminOverviewRouter } from "../routes/createAdminOverviewRouter.js";
const url = process.env.ADMIN_NOTIFICATION_TEST_DATABASE_URL;
test(
  "admin notifications, reporting, permissions and presence",
  { skip: !url },
  async (t) => {
    const admin = new Pool({ connectionString: url });
    const name = `admin_notifications_${randomUUID().replaceAll("-", "")}`;
    await admin.query(`CREATE DATABASE "${name}"`);
    const config = new URL(url!);
    config.pathname = `/${name}`;
    const db = new Pool({ connectionString: config.toString() });
    const sent: AdminMail[] = [];
    let fail = false;
    const service = createAdminNotifications(db, async (mail) => {
      if (fail) throw new Error("private provider error");
      sent.push(mail);
    });
    try {
      await db.query(`CREATE TABLE users(userid TEXT PRIMARY KEY,full_name TEXT,email TEXT,access_role TEXT,status TEXT,last_active TIMESTAMPTZ);
      CREATE TABLE auth_sessions(user_id TEXT,last_seen_at TIMESTAMPTZ,logout_at TIMESTAMPTZ,revoked_at TIMESTAMPTZ,expires_at TIMESTAMPTZ);
      CREATE TABLE inventory_inquiries(id TEXT,full_name TEXT,email TEXT,phone TEXT,property_address TEXT,property_model TEXT,message TEXT,submitted_at TIMESTAMPTZ);
      CREATE TABLE access_requests(full_name TEXT,email TEXT,phone_number TEXT,company TEXT,status TEXT,created_at TIMESTAMPTZ);CREATE TABLE floor_plans(id TEXT);CREATE TABLE agencies(id TEXT);
      CREATE TABLE properties(property_id TEXT,is_our_inventory BOOLEAN,is_hidden BOOLEAN);
      CREATE TABLE transactions(transaction_id INTEGER,property_id TEXT,status TEXT,updated_on TIMESTAMPTZ);
      CREATE TABLE buildbase_sync_events(event_type TEXT,event_status TEXT,created_at TIMESTAMPTZ,details JSONB);
      CREATE TABLE buildbase_sync_batches(batch_id TEXT,applied_at TIMESTAMPTZ,summary JSONB);
      CREATE TABLE buildbase_sync_schedule(last_run_at TIMESTAMPTZ,last_status TEXT,updated_at TIMESTAMPTZ);
      INSERT INTO properties VALUES ('active',true,false),('pending',true,false),('hidden',true,true);
      INSERT INTO transactions VALUES (1,'active','Active',now()),(2,'pending','Pending',now()),(3,'hidden','Active',now());
      INSERT INTO users VALUES ('a','Alice','alice@example.test','SuperAdmin','Active',now()),('b','Bob','bob@example.test','SuperAdmin','Active',now()-interval '2 hours'),('c','Client','client@example.test','Agent','Active',null),('d','Disabled','disabled@example.test','SuperAdmin','Inactive',now());
      INSERT INTO auth_sessions VALUES ('a',now(),null,null,now()+interval '1 hour'),('b',now()-interval '2 hours',now(),null,now()+interval '1 hour');
      INSERT INTO inventory_inquiries(id,full_name,email,property_address,message,submitted_at) VALUES ('1','Client','client@example.test','123 Test','Interested',now()),('2','Buyer','buyer@example.test','456 Test','Call me',now());
      INSERT INTO access_requests VALUES ('New User','new@example.test','123','Agency','Pending',now());INSERT INTO floor_plans VALUES ('1');INSERT INTO agencies VALUES ('1');`);
      await db.query(ADMIN_NOTIFICATION_SCHEMA);
      await t.test(
        "defaults disable emails; only selected active superadmins receive deduplicated notifications",
        async () => {
          await service.enqueue("inquiry", "inquiry:1", "New inquiry", "Test");
          assert.equal(
            (await db.query("SELECT * FROM admin_notification_outbox"))
              .rowCount,
            0,
          );
          await db.query(
            "UPDATE admin_notification_settings SET recipient_ids=ARRAY['a','b','c','d'] WHERE kind='inquiry'",
          );
          await service.enqueue("inquiry", "inquiry:1", "New inquiry", "Test");
          await service.enqueue("inquiry", "inquiry:1", "New inquiry", "Test");
          assert.equal(
            (await db.query("SELECT * FROM admin_notification_outbox"))
              .rowCount,
            2,
          );
          await service.processQueue();
          assert.deepEqual(
            sent.map((m) => m.to),
            ["alice@example.test", "bob@example.test"],
          );
          await service.processQueue();
          assert.equal(sent.length, 2);
        },
      );
      await t.test(
        "removed recipients do not receive queued mail; failed deliveries retry without exposing provider secrets",
        async () => {
          await service.enqueue("inquiry", "inquiry:2", "New inquiry", "Test");
          await db.query(
            "UPDATE admin_notification_settings SET recipient_ids=ARRAY['a'] WHERE kind='inquiry'",
          );
          fail = true;
          await service.processQueue();
          let row = (
            await db.query(
              "SELECT * FROM admin_notification_outbox WHERE event_key='inquiry:2' AND recipient_id='a'",
            )
          ).rows[0];
          assert.equal(row.attempts, 1);
          assert.match(row.last_error, /Verify the no-reply mailbox/);
          assert(!row.last_error.includes("private"));
          fail = false;
          await db.query(
            "UPDATE admin_notification_outbox SET next_attempt_at=now() WHERE event_key='inquiry:2'",
          );
          await service.processQueue();
          assert.equal(sent.length, 3);
        },
      );
      await t.test(
        "daily report includes additions, before/after changes, errors and the last successful sync once per day",
        async () => {
          await db.query(
            "UPDATE admin_notification_settings SET recipient_ids=ARRAY['a'],report_hour=20,report_time='20:00' WHERE kind='daily_buildbase'",
          );
          const now = new Date("2026-10-29T21:00:00Z");
          await db.query(`INSERT INTO buildbase_sync_events VALUES ('Apply','Completed','2026-10-29T12:00:00Z','{}'),('Preview','Failed','2026-10-29T18:00:00Z','{"error":"Upstream timeout"}');
        INSERT INTO buildbase_sync_batches VALUES ('batch','2026-10-29T12:00:00Z','{"propertiesInserted":2,"propertiesUpdated":1,"changes":[{"address":"123 Test","propertyChanges":{"list_price":{"before":10,"after":20}}}]}');
        INSERT INTO buildbase_sync_schedule VALUES ('2026-10-29T18:00:00Z','Failed',now());`);
          await service.dailyReport(new Date("2026-10-29T19:00:00Z"));
          assert.equal(
            (
              await db.query(
                "SELECT * FROM admin_notification_outbox WHERE kind='daily_buildbase'",
              )
            ).rowCount,
            0,
          );
          await service.dailyReport(now);
          await service.dailyReport(now);
          const rows = (
            await db.query(
              "SELECT * FROM admin_notification_outbox WHERE kind='daily_buildbase'",
            )
          ).rows;
          assert.equal(rows.length, 1);
          assert.match(rows[0].body, /Properties added: 2/);
          assert.match(rows[0].body, /Upstream timeout/);
          assert.equal(
            rows[0].details.batches[0].summary.changes[0].address,
            "123 Test",
          );
          assert(rows[0].details.lastSuccessfulSync);
          assert.equal(rows[0].details.kind, "buildbase_daily");
          assert.equal(rows[0].details.period.from, "2026-10-29T00:00:00.000Z");
          assert.deepEqual(rows[0].details.inventory, {
            active: 1,
            pending: 1,
          });
        },
      );
      const app = express();
      app.use(express.json());
      const auth: express.RequestHandler = (req, res, next) =>
        req.headers["x-role"] ? next() : void res.sendStatus(401);
      const superadmin: express.RequestHandler = (req, res, next) =>
        req.headers["x-role"] === "SuperAdmin"
          ? next()
          : void res.sendStatus(403);
      app.use(
        "/notifications",
        createAdminNotificationsRouter(db, auth, superadmin, service.sendNow),
      );
      app.use("/overview", createAdminOverviewRouter(db, auth, superadmin));
      const server = app.listen(0, "127.0.0.1");
      await new Promise<void>((resolve) => server.once("listening", resolve));
      const address = server.address() as import("node:net").AddressInfo;
      const api = (path: string, options: RequestInit = {}) =>
        fetch(`http://127.0.0.1:${address.port}${path}`, {
          ...options,
          headers: {
            "x-role": "SuperAdmin",
            "Content-Type": "application/json",
            ...options.headers,
          },
        });
      try {
        await t.test(
          "settings and presence are superadmin-only; recipient validation and retry are enforced",
          async () => {
            assert.equal(
              (await fetch(`http://127.0.0.1:${address.port}/notifications`))
                .status,
              401,
            );
            assert.equal(
              (await api("/notifications", { headers: { "x-role": "Agent" } }))
                .status,
              403,
            );
            assert.equal(
              (await api("/overview", { headers: { "x-role": "Agent" } }))
                .status,
              403,
            );
            assert.equal(
              (
                await api("/notifications/inquiry", {
                  method: "PUT",
                  body: JSON.stringify({ recipientIds: ["c"] }),
                })
              ).status,
              400,
            );
            assert.equal(
              (
                await api("/notifications/inquiry", {
                  method: "PUT",
                  body: JSON.stringify({
                    recipientIds: ["a", "b"],
                    reportHour: 24,
                  }),
                })
              ).status,
              400,
            );
            assert.equal(
              (
                await api("/notifications/inquiry", {
                  method: "PUT",
                  body: JSON.stringify({ recipientIds: ["a", "b"] }),
                })
              ).status,
              200,
            );
            const settings = await (await api("/notifications")).json();
            assert.equal(settings.admins.length, 2);
            const pending = (
              await db.query(
                "SELECT id FROM admin_notification_outbox WHERE sent_at IS NULL LIMIT 1",
              )
            ).rows[0];
            assert.equal(
              (
                await api(`/notifications/retry/${pending.id}`, {
                  method: "POST",
                })
              ).status,
              200,
            );
          },
        );
        await t.test(
          "manual sends queue real reports independently and Mountain times persist",
          async () => {
            await db.query(
              "UPDATE admin_notification_settings SET recipient_ids=ARRAY['a'] WHERE kind='access_request'",
            );
            for (const kind of ["access_request", "inquiry", "daily_buildbase"])
              assert.equal(
                (await api(`/notifications/send/${kind}`, { method: "POST" }))
                  .status,
                202,
              );
            assert.equal(
              (
                await api("/notifications/send/access_request", {
                  method: "POST",
                  headers: { "x-role": "Agent" },
                })
              ).status,
              403,
            );
            const rows = (
              await db.query(
                "SELECT * FROM admin_notification_outbox WHERE event_key LIKE 'manual:%'",
              )
            ).rows;
            assert.equal(new Set(rows.map((row) => row.kind)).size, 3);
            assert(
              rows
                .find((row) => row.kind === "access_request")
                .body.includes("new@example.test"),
            );
            assert.equal(
              (
                await api("/notifications/daily_buildbase", {
                  method: "PUT",
                  body: JSON.stringify({
                    recipientIds: ["a"],
                    reportHour: 17,
                    reportTime: "17:35",
                    reportTimezone: "America/Edmonton",
                  }),
                })
              ).status,
              200,
            );
            const saved = (
              await db.query(
                "SELECT * FROM admin_notification_settings WHERE kind='daily_buildbase'",
              )
            ).rows[0];
            assert.equal(saved.report_time, "17:35");
            assert.equal(saved.report_timezone, "America/Edmonton");
          },
        );
        await t.test(
          "Mountain daily report uses the local date and excludes the previous local day",
          async () => {
            await db.query(
              "INSERT INTO buildbase_sync_events VALUES ('Preview','Failed','2026-10-29T05:00:00Z','{\"error\":\"Previous local day\"}'),('Preview','Failed','2026-10-30T01:00:00Z','{\"error\":\"Current local day\"}')",
            );
            await service.dailyReport(new Date("2026-10-30T02:00:00Z"), true);
            const report = (
              await db.query(
                "SELECT * FROM admin_notification_outbox WHERE kind='daily_buildbase' ORDER BY id DESC LIMIT 1",
              )
            ).rows[0];
            assert.equal(
              report.subject,
              "Radar daily Buildbase report — 2026-10-29",
            );
            assert.equal(
              report.details.period.from,
              "2026-10-29T06:00:00.000Z",
            );
            assert(report.body.includes("Current local day"));
            assert(!report.body.includes("Previous local day"));
          },
        );
        await t.test(
          "overview includes every current and recent user, correct counts and no emails",
          async () => {
            const overview = await (await api("/overview")).json();
            assert.equal(overview.people.length, 2);
            assert.equal(overview.people[0].name, "Alice");
            assert.equal(overview.people[0].isActive, true);
            assert.equal(overview.people[1].isActive, false);
            assert.deepEqual(overview.counts, {
              inquiries: 2,
              floorPlans: 1,
              agencies: 1,
            });
            assert(!JSON.stringify(overview).includes("@example.test"));
          },
        );
      } finally {
        await new Promise<void>((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        );
      }
    } finally {
      await db.end();
      await admin.query(`DROP DATABASE "${name}"`);
      await admin.end();
    }
  },
);

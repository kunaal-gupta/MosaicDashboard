import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
const url = process.env.ADMIN_NOTIFICATION_TEST_DATABASE_URL;
test(
  "Buildbase reports preserve actual sync results, changed values and all history",
  { skip: !url },
  async () => {
    const admin = new Pool({ connectionString: url });
    const name = `buildbase_reporting_${randomUUID().replaceAll("-", "")}`;
    await admin.query(`CREATE DATABASE "${name}"`);
    const target = new URL(url!);
    Object.assign(process.env, {
      NODE_ENV: "test",
      DB_HOST: target.hostname,
      DB_PORT: target.port || "5432",
      DB_USER: decodeURIComponent(target.username),
      DB_PASSWORD: decodeURIComponent(target.password),
      DB_NAME: name,
    });
    const { pool } = await import("../db.js");
    try {
      const { default: initDb } = await import("../initDB.js");
      await initDb();
      const {
        applyBuildbasePreviewRows,
        getBuildbaseSyncActivity,
        cleanupBuildbaseSyncHistory,
      } = await import("../services/buildbaseSyncService.js");
      const row = {
        property: {
          property_builder: "Rohit Homes",
          community: "Test Community",
          block_lot: "1-1",
          legal_plan: "",
          address: "123 Test Road",
          beds: 3,
          baths: 2,
          size: 1500,
          is_our_inventory: true,
        },
        transaction: {
          status: "Active",
          list_price: 500000,
          dom: 0,
          sold_price: null,
          sold_date: null,
        },
      };
      const first = await applyBuildbasePreviewRows([row], {
        email: "system@example.test",
      });
      assert.equal(first.summary.propertiesInserted, 1);
      const second = await applyBuildbasePreviewRows(
        [
          {
            ...row,
            property: { ...row.property, beds: 4 },
            transaction: { ...row.transaction, list_price: 475000 },
          },
          {},
        ],
        { email: "system@example.test" },
      );
      assert.equal(second.summary.propertiesUpdated, 1);
      assert.equal(second.summary.skippedRows, 1);
      const batch = (
        await pool.query(
          "SELECT summary FROM buildbase_sync_batches WHERE batch_id=$1",
          [second.batchId],
        )
      ).rows[0].summary;
      assert.equal(batch.changes[0].audit.propertyChanges.beds.before, 3);
      assert.equal(batch.changes[0].audit.propertyChanges.beds.after, 4);
      assert.equal(
        Number(batch.changes[0].audit.transactionChanges.list_price.before),
        500000,
      );
      assert.equal(
        Number(batch.changes[0].audit.transactionChanges.list_price.after),
        475000,
      );
      assert.equal(batch.changes[1].property, "skipped");
      assert.match(batch.changes[1].reason, /Requires community/);
      await pool.query(
        "INSERT INTO buildbase_sync_events(event_type,event_status,details,created_at) VALUES ('Apply','Completed','{}',now()-interval '180 days'),('Apply','Failed','{\"error\":\"Fixture failure\"}',now())",
      );
      await cleanupBuildbaseSyncHistory();
      const history = await getBuildbaseSyncActivity();
      assert.equal(history.events.length, 4);
      assert.equal(history.lastSync.event_status, "Failed");
      assert.equal(history.lastSuccessfulSync.event_status, "Completed");
    } finally {
      await pool.end();
      await admin.query(`DROP DATABASE "${name}"`);
      await admin.end();
    }
  },
);

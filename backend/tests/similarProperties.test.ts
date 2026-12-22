import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import express from "express";
import { createSimilarPropertiesHandler } from "../routes/createSimilarPropertiesHandler.js";
const url = process.env.ADMIN_NOTIFICATION_TEST_DATABASE_URL;
test(
  "similar listing endpoint uses current statuses, hides unpublished/external listings and returns top nine",
  { skip: !url },
  async () => {
    const admin = new Pool({ connectionString: url });
    const name = `similar_${randomUUID().replaceAll("-", "")}`;
    await admin.query(`CREATE DATABASE "${name}"`);
    const config = new URL(url!);
    config.pathname = `/${name}`;
    const db = new Pool({ connectionString: config.toString() });
    let server: import("node:http").Server | undefined;
    const id = randomUUID(),
      pending = randomUUID(),
      hidden = randomUUID(),
      external = randomUUID(),
      sold = randomUUID();
    try {
      await db.query(
        `CREATE TABLE properties(property_id UUID PRIMARY KEY,address TEXT,community TEXT,model TEXT,interiors TEXT,property_builder TEXT,property_class TEXT,building_type TEXT,property_style TEXT,beds INT,baths NUMERIC,size NUMERIC,garage_type TEXT,is_hidden BOOLEAN,is_our_inventory BOOLEAN);CREATE TABLE transactions(transaction_id UUID DEFAULT gen_random_uuid(),property_id UUID,list_price NUMERIC,status TEXT,updated_on TIMESTAMPTZ);`,
      );
      const insert = async (
        id: string,
        status: string,
        isHidden = false,
        ours = true,
        price = 500000,
      ) => {
        await db.query(
          "INSERT INTO properties VALUES($1,$2,'Keswick','Bergen','Modern','Rohit Homes','Single Family','Detached','2 Storey',3,2.5,1500,'Single Attached',$3,$4)",
          [id, `Address ${id}`, isHidden, ours],
        );
        await db.query(
          "INSERT INTO transactions(property_id,list_price,status,updated_on) VALUES($1,$2,$3,now())",
          [id, price, status],
        );
      };
      await insert(id, "Active");
      await insert(pending, "Pending");
      await insert(hidden, "Active", true);
      await insert(external, "Active", false, false);
      await insert(sold, "Sold");
      for (let n = 0; n < 12; n++)
        await insert(randomUUID(), "Active", false, true, 500000 + n * 1000);
      await db.query(
        "INSERT INTO transactions(property_id,list_price,status,updated_on) VALUES($1,500000,'Active',now()-interval '2 days'),($2,500000,'Active',now()-interval '2 days')",
        [pending, sold],
      );
      const app = express();
      app.get("/:propertyId/similar", createSimilarPropertiesHandler(db));
      server = app.listen(0, "127.0.0.1");
      await new Promise<void>((r) => server!.once("listening", r));
      const port = (server.address() as import("node:net").AddressInfo).port;
      const get = (key: string) =>
        fetch(`http://127.0.0.1:${port}/${key}/similar`);
      const response = await get(id.toUpperCase());
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const { matches } = await response.json();
      assert.equal(matches.length, 9);
      assert(
        matches.every(
          (p: { id: string; status: string }) =>
            p.status === "Active" &&
            !new Set<string>([id, pending, hidden, external, sold]).has(p.id),
        ),
      );
      assert.equal(matches[0].score, 100);
      assert(
        matches.every((p: { score: number }) => p.score >= 0 && p.score <= 100),
      );
      assert.equal((await get(hidden)).status, 404);
      assert.equal((await get(external)).status, 404);
      assert.equal((await get("invalid")).status, 400);
      await db.query(
        "UPDATE transactions SET status='Pending' WHERE property_id<>$1",
        [id],
      );
      assert.deepEqual((await (await get(id)).json()).matches, []);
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

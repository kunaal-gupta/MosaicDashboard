import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import express from "express";
import { CLIENT_ACTIVITY_SCHEMA } from "../services/clientActivitySchema.js";
import { recordClientActivity } from "../services/clientActivity.js";
import { createAgentClientsRouter } from "../routes/createAgentClientsRouter.js";
import { requireInviteOwner } from "../middleware/inviteOwner.js";
const url = process.env.ADMIN_NOTIFICATION_TEST_DATABASE_URL;
test(
  "agent client relationships, bookmarks, sessions and activity stay ownership-scoped",
  { skip: !url },
  async () => {
    const admin = new Pool({ connectionString: url });
    const name = `agent_clients_${randomUUID().replaceAll("-", "")}`;
    await admin.query(`CREATE DATABASE "${name}"`);
    const config = new URL(url!);
    config.pathname = `/${name}`;
    const db = new Pool({ connectionString: config.toString() });
    let server: import("node:http").Server | undefined;
    const property = randomUUID(),
      otherProperty = randomUUID(),
      session = randomUUID(),
      oldSession = randomUUID();
    try {
      await db.query(`CREATE TABLE users(userid TEXT PRIMARY KEY,full_name TEXT,email TEXT,access_role TEXT,status TEXT,company TEXT,last_active TIMESTAMPTZ);
   CREATE TABLE auth_sessions(session_id UUID PRIMARY KEY,user_id TEXT,login_at TIMESTAMPTZ,last_seen_at TIMESTAMPTZ,logout_at TIMESTAMPTZ,revoked_at TIMESTAMPTZ,expires_at TIMESTAMPTZ,logout_reason TEXT);
   CREATE TABLE client_invites(invite_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),agent_id TEXT,accepted_client_id TEXT,invite_email TEXT,client_name TEXT,invite_access_role TEXT,status TEXT,permissions JSONB DEFAULT '{}',accepted_at TIMESTAMPTZ,created_at TIMESTAMPTZ DEFAULT now(),updated_at TIMESTAMPTZ DEFAULT now());
   CREATE TABLE agent_client_access(relationship_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),agent_id TEXT,client_id TEXT,permissions JSONB DEFAULT '{}',source_invite_id UUID,status TEXT,created_at TIMESTAMPTZ DEFAULT now(),updated_at TIMESTAMPTZ DEFAULT now(),UNIQUE(agent_id,client_id));
   CREATE TABLE properties(property_id UUID PRIMARY KEY,address TEXT,community TEXT,model TEXT,is_hidden BOOLEAN DEFAULT false);
   CREATE TABLE floor_plans(floor_plan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),model_type TEXT);
   CREATE TABLE user_favorites(user_id TEXT,property_id UUID,dashboard_type TEXT,created_at TIMESTAMPTZ DEFAULT now());
   CREATE TABLE user_hotlist_properties(user_id TEXT,property_id UUID,created_at TIMESTAMPTZ DEFAULT now());
   CREATE TABLE inventory_inquiries(inquiry_id UUID DEFAULT gen_random_uuid(),email TEXT,phone TEXT,preferred_contact TEXT,timeline TEXT,home_type TEXT,message TEXT,property_id UUID,property_address TEXT,property_community TEXT,property_model TEXT,submitted_at TIMESTAMPTZ DEFAULT now());
   CREATE TABLE report_download_logs(log_id UUID DEFAULT gen_random_uuid(),downloaded_by TEXT,downloaded_at TIMESTAMPTZ DEFAULT now(),report_type TEXT,file_name TEXT,community TEXT,property_count INTEGER);
   INSERT INTO users VALUES ('a','Agent A','a@example.test','Agent','Active','Agency',now()),('b','Agent B','b@example.test','Agent','Active','Agency',now()),('c1','Client One','c1@example.test','Builder/Client','Active','Company',now()),('c2','Other Client','c2@example.test','Builder/Client','Active','Company',now()),('c3','Revoked Client','c3@example.test','Builder/Client','Active','Company',now()),('c4','Legacy Client','c4@example.test','Builder/Client','Active','Company',now());
   INSERT INTO agent_client_access(agent_id,client_id,status,created_at) VALUES ('a','c1','ACTIVE',now()-interval '2 days'),('b','c2','ACTIVE',now()-interval '2 days'),('a','c3','REVOKED',now()-interval '2 days');
   INSERT INTO client_invites(agent_id,accepted_client_id,invite_email,client_name,invite_access_role,status,accepted_at) VALUES ('a','c4','c4@example.test','Legacy Client','Builder/Client','ACCEPTED',now()-interval '5 days'),('a',null,'pending@example.test','Pending Client','Builder/Client','PENDING',null),('b',null,'otherpending@example.test','Other Pending','Builder/Client','PENDING',null);`);
      await db.query(CLIENT_ACTIVITY_SCHEMA);
      await db.query(CLIENT_ACTIVITY_SCHEMA);
      assert.equal(
        (
          await db.query(
            "SELECT * FROM agent_client_access WHERE client_id='c4'",
          )
        ).rowCount,
        1,
      );
      assert.equal(
        (
          await db.query(
            "SELECT status FROM agent_client_access WHERE client_id='c3'",
          )
        ).rows[0].status,
        "REVOKED",
      );
      await db.query(
        "INSERT INTO properties(property_id,address,community,model) VALUES ($1,'123 Client Home','Keswick','Bergen'),($2,'Other Home','Other Community','Other Model')",
        [property, otherProperty],
      );
      await db.query(
        `INSERT INTO auth_sessions(session_id,user_id,login_at,last_seen_at,expires_at) VALUES ($1,'c1',now()-interval '1 hour',now(),now()+interval '1 day');`,
        [session],
      );
      await db.query("INSERT INTO floor_plans(model_type) VALUES ('Bergen')");
      await db.query(
        `INSERT INTO auth_sessions(session_id,user_id,login_at,last_seen_at,logout_at,expires_at) VALUES ($1,'c1',now()-interval '1 day',now()-interval '23 hours',now()-interval '23 hours',now()+interval '1 day')`,
        [oldSession],
      );
      await db.query(
        `INSERT INTO user_favorites VALUES ('c1',$1,'INVENTORY',now()),('c2',$2,'INVENTORY',now())`,
        [property, otherProperty],
      );
      await db.query(
        "INSERT INTO user_hotlist_properties(user_id,property_id) VALUES ('c1',$1),('c2',$2)",
        [property, otherProperty],
      );
      await db.query(
        "INSERT INTO report_download_logs(downloaded_by,report_type,file_name,community,property_count) VALUES ('c1','Inventory','Homes.pdf','Keswick',4),('c2','Inventory','Other.pdf','Other Community',5)",
      );
      await db.query(
        `INSERT INTO inventory_inquiries(email,message,property_address,submitted_at) VALUES ('C1@example.test','Own client question','123 Client Home',now()),('c2@example.test','Other agent question','Other Home',now()),('c3@example.test','Revoked question','Revoked Home',now()),('c1@example.test','Before linked','Older Home',now()-interval '4 days'),('unknown@example.test','Unlinked question','Unlinked Home',now())`,
      );
      const app = express();
      app.use(express.json());
      const auth: express.RequestHandler = (req, res, next) => {
        const id = req.header("x-user");
        if (!id) return void res.sendStatus(401);
        req.user = {
          id,
          role: req.header("x-role") || "Agent",
          sessionId: req.header("x-session") || session,
        };
        next();
      };
      app.use("/clients", createAgentClientsRouter(db, auth));
      app.all("/invite-management", auth, requireInviteOwner, (_req, res) =>
        res.sendStatus(204),
      );
      server = app.listen(0, "127.0.0.1");
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const port = (server.address() as import("node:net").AddressInfo).port;
      const api = (path: string, user = "a", role = "Agent", body?: unknown) =>
        fetch(`http://127.0.0.1:${port}${path}`, {
          method: body ? "POST" : "GET",
          headers: {
            "x-user": user,
            "x-role": role,
            "Content-Type": "application/json",
          },
          body: body ? JSON.stringify(body) : undefined,
        });
      assert.equal((await api("/clients", "", "Agent")).status, 401);
      assert.equal((await api("/clients", "c1", "Builder/Client")).status, 403);
      const list = await (await api("/clients?agentId=b")).json();
      assert.deepEqual(
        list.clients.map((c: { clientId: string }) => c.clientId).sort(),
        ["c1", "c3", "c4"],
      );
      assert.equal(list.invites.length, 1);
      assert.equal(list.invites[0].name, "Pending Client");
      assert.equal(
        list.clients.find((c: { clientId: string }) => c.clientId === "c3")
          .hotlist,
        null,
      );
      const inquiries = await (
        await api("/clients/inquiries?agentId=b")
      ).json();
      assert.equal(inquiries.inquiries.length, 1);
      assert.equal(inquiries.inquiries[0].message, "Own client question");
      assert.equal(
        (await (await api("/clients/inquiries?clientId=c2")).json()).inquiries
          .length,
        0,
      );
      assert.equal(
        (await (await api("/clients/inquiries", "a", "Admin")).json()).inquiries
          .length,
        1,
      );
      assert.equal(
        (await (await api("/clients/inquiries", "admin", "SuperAdmin")).json())
          .inquiries.length,
        2,
      );
      assert.equal(
        (await api("/clients/inquiries", "c1", "Builder/Client")).status,
        403,
      );
      assert.equal((await api("/clients", "a", "Admin")).status, 200);
      const own = list.clients.find(
        (c: { clientId: string }) => c.clientId === "c1",
      ).id;
      const other = (
        await db.query(
          "SELECT relationship_id FROM agent_client_access WHERE client_id='c2'",
        )
      ).rows[0].relationship_id;
      assert.equal((await api(`/clients/${other}`)).status, 404);
      const permissions={inventoryAccess:true,analyticsAccess:false,quickPossessionAccess:false,promotionalsAccess:true,modelsAccess:false,inventoryCommunities:['Keswick'],analyticsCommunities:[]};
      const updatePermissions=(id:string,user='a',role='Agent',value:unknown=permissions)=>fetch(`http://127.0.0.1:${port}/clients/${id}/permissions`,{method:'PATCH',headers:{'x-user':user,'x-role':role,'Content-Type':'application/json'},body:JSON.stringify({permissions:value})});
      assert.equal((await updatePermissions(other)).status,404);
      assert.equal((await updatePermissions(own,'b')).status,404);
      assert.equal((await updatePermissions(own,'c1','Builder/Client')).status,403);
      assert.equal((await updatePermissions(own,'a','Agent',{...permissions,modelsAccess:'false'})).status,400);
      assert.equal((await updatePermissions(own,'a','Agent',{...permissions,inventoryAccess:false,promotionalsAccess:false})).status,400);
      const savedPermissions=await updatePermissions(own);
      assert.equal(savedPermissions.status,200);
      assert.deepEqual((await savedPermissions.json()).permissions,permissions);
      assert.deepEqual((await (await api(`/clients/${own}`)).json()).client.permissions,permissions);
      assert.equal((await updatePermissions(own,'a','Admin')).status,200);
      assert.equal((await updatePermissions(other,'admin','SuperAdmin')).status,200);

      assert.equal((await api(`/clients/${own}`, "b")).status, 404);
      assert.equal(
        (await api(`/clients/${own}`, "admin", "SuperAdmin")).status,
        200,
      );
      assert.equal(
        (
          await api("/clients/activity", "c1", "Builder/Client", {
            kind: "PROPERTY_VIEW",
            propertyId: property,
            userId: "c2",
            label: "forged address",
          })
        ).status,
        204,
      );
      await api("/clients/activity", "c1", "Builder/Client", {
        kind: "PROPERTY_VIEW",
        propertyId: property,
        label: "another forged address",
      });
      assert.equal(
        (await db.query("SELECT * FROM client_activity WHERE user_id='c1'"))
          .rowCount,
        1,
      );
      assert.equal(
        (await db.query("SELECT * FROM client_activity WHERE user_id='c2'"))
          .rowCount,
        0,
      );
      assert.equal(
        (
          await api("/clients/activity", "c1", "Builder/Client", {
            kind: "LOGIN_SUCCESS",
          })
        ).status,
        400,
      );
      await recordClientActivity(db, "c1", session, {
        kind: "HOTLIST_ADDED",
        propertyId: property,
      });
      await recordClientActivity(db, "c1", session, {
        kind: "HOTLIST_REMOVED",
        propertyId: property,
      });
      await recordClientActivity(db, "c1", session, {
        kind: "HOTLIST_ADDED",
        propertyId: property,
      });
      await recordClientActivity(db, "c3", undefined, {
        kind: "PROPERTY_VIEW",
        propertyId: property,
      });
      assert.equal(
        (await db.query("SELECT * FROM client_activity WHERE user_id='c3'"))
          .rowCount,
        0,
      );
      const priorEvents = Number(
        (
          await db.query(
            "SELECT COUNT(*) FROM client_activity WHERE user_id='c1'",
          )
        ).rows[0].count,
      );
      await Promise.all(
        Array.from({ length: 4 }, () =>
          recordClientActivity(db, "c1", session, {
            kind: "MODEL_VIEW",
            label: "Bergen",
          }),
        ),
      );
      assert.equal(
        Number(
          (
            await db.query(
              "SELECT COUNT(*) FROM client_activity WHERE user_id='c1'",
            )
          ).rows[0].count,
        ),
        priorEvents + 1,
      );
      assert.equal((await api("/clients/not-a-uuid")).status, 404);
      assert.equal(
        (await api(`/clients/${own}?before=999999999999999999999999`)).status,
        400,
      );
      const detail = await (await api(`/clients/${own}`)).json();
      assert.equal(detail.favorites[0].address, "123 Client Home");
      assert.equal(detail.hotlist.length, 1);
      assert.equal(detail.hotlist[0].address, "123 Client Home");
      assert.equal(detail.sessions.length, 2);
      assert(
        detail.sessions.some(
          (s: { status: string }) => s.status === "Logged out",
        ),
      );
      assert.equal(detail.reports.length, 1);
      assert.equal(detail.communities[0].community, "Keswick");
      assert.equal(
        detail.activity.find(
          (e: { kind: string }) => e.kind === "PROPERTY_VIEW",
        ).label,
        "123 Client Home",
      );
      assert(!JSON.stringify(detail).includes("Other Home"));
      assert(!JSON.stringify(detail).includes("ipAddress"));
      assert(!JSON.stringify(detail).includes("token"));
      await db.query(
        "INSERT INTO client_activity(user_id,kind,label) SELECT 'c1','MODEL_VIEW','Model '||n FROM generate_series(1,60)n",
      );
      // Legacy generic page events and likes must not fill the visible timeline.
      await db.query(
        "INSERT INTO client_activity(user_id,kind,label) VALUES ('c1','PAGE_VIEW','LANDING'),('c1','PAGE_VIEW','ADMIN'),('c1','FAVORITE_ADDED','Liked home')",
      );
      const beforeGeneric = (
        await db.query("SELECT COUNT(*) FROM client_activity")
      ).rows[0].count;
      await api("/clients/activity", "c1", "Builder/Client", {
        kind: "PAGE_VIEW",
        label: "LANDING",
      });
      assert.equal(
        (await db.query("SELECT COUNT(*) FROM client_activity")).rows[0].count,
        beforeGeneric,
      );
      await api("/clients/activity", "c1", "Builder/Client", {
        kind: "PAGE_VIEW",
        label: "QUICK_POSSESSION",
      });
      await api("/clients/activity", "c1", "Builder/Client", {
        kind: "PAGE_VIEW",
        label: "PRICE_DROPS",
      });
      const first = await (await api(`/clients/${own}`)).json();
      assert(
        !first.activity.some(
          (e: { kind: string; label: string }) =>
            e.kind.startsWith("FAVORITE") ||
            ["LANDING", "ADMIN"].includes(e.label),
        ),
      );
      assert(
        first.activity.some(
          (e: { kind: string; label: string }) =>
            e.label === "QUICK_POSSESSION",
        ),
      );
      assert.equal(
        first.interests.filter((e: { kind: string }) => e.kind === "MODEL_VIEW")
          .length,
        61,
      );
      assert.equal(
        first.interests.find(
          (e: { label: string }) => e.label === "PRICE_DROPS",
        ).views,
        1,
      );
      assert.equal(
        first.interests.find(
          (e: { kind: string }) => e.kind === "PROPERTY_VIEW",
        ).views,
        1,
      );
      assert(
        !first.interests.some((e: { label: string }) =>
          ["LANDING", "ADMIN"].includes(e.label),
        ),
      );
      assert.equal(first.activity.length, 50);
      assert(first.nextCursor);
      const next = await (
        await api(`/clients/${own}?before=${first.nextCursor}`)
      ).json();
      assert.equal(next.activity.length, 17);
      assert.equal(
        new Set([...first.activity, ...next.activity].map((e) => e.id)).size,
        67,
      );
      assert.equal((await api("/invite-management?agentId=b")).status, 403);
      assert.equal((await api("/invite-management?agentId=a")).status, 204);
      assert.equal(
        (await api("/invite-management", "a", "Agent", { agentId: "b" }))
          .status,
        403,
      );
      assert.equal(
        (
          await api("/invite-management", "c1", "Builder/Client", {
            agentId: "c1",
          })
        ).status,
        403,
      );
      await db.query(
        "UPDATE agent_client_access SET status='REVOKED' WHERE client_id='c1'",
      );
      assert.equal((await api(`/clients/${own}`)).status, 404);
      assert.equal((await updatePermissions(own)).status,404);
      assert.equal(
        (await (await api("/clients/inquiries")).json()).inquiries.length,
        0,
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

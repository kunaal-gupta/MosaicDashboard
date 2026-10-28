import test from 'node:test';
import express from 'express';
import { createBase44SyncRouter } from '../routes/createBase44SyncRouter.js';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Pool } from 'pg';
import { fetchListingMedia } from '../services/listingMedia.js';
import { saveFloorPlan, deleteFloorPlan } from '../services/floorPlanMutation.js';
import { Base44SyncService } from '../services/base44SyncService.js';
import {
  Base44ImageStore,
  imageHash,
  validateImageUrl,
  isPublicAddress,
  imageExtension
} from '../services/base44ImageStore.js';
import { FLOOR_PLAN_INTERIORS_SCHEMA } from '../services/floorPlanInteriorsSchema.js';
import { BASE44_SYNC_SCHEMA } from '../services/base44SyncSchema.js';
import {
  buildComparison,
  parseGalleries,
  normalizeName,
  modelDetailsFromBase44
} from '../services/base44SyncModel.js';
import type { SourcePlan, SyncPreview, SyncChoice } from '../services/base44SyncModel.js';
const png = (tag: string) =>
  Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.from(tag)]);
const source = (): SourcePlan => ({
  id: 'source-1',
  name: 'Fen',
  galleries: [
    { name: 'Modern', images: ['https://media.base44.com/a.png', 'https://media.base44.com/b.png'] }
  ]
});
const choices = (preview: SyncPreview): SyncChoice[] =>
  preview.plans.map((plan) => ({
    sourceId: plan.sourceId,
    selected: true,
    targetId: plan.targetId,
    create: !plan.targetId,
    interiors: plan.interiors.map((interior) => ({
      key: interior.key,
      name: interior.name,
      selected: true
    }))
  }));
test('normalization and gallery mapping preserve interior grouping and order', () => {
  assert.equal(normalizeName(' FÉN--Model '), normalizeName('fen model'));
  const groups = parseGalleries({
    id: 'x',
    name: 'Plan',
    galleries: [
      { name: 'Modern', images: ['a', 'b'] },
      { name: ' modern ', images: ['c'] }
    ]
  });
  assert.equal(groups.length, 1);
  assert.deepEqual(
    groups[0].images.map((image) => image.url),
    ['a', 'b', 'c']
  );
  assert.ok(parseGalleries({ id: 'x', name: 'Plan', galleries: ['url'] })[0].warnings.length);
});
test('ambiguous names require manual review; unmatched plans default to skip', () => {
  const radar = [
    { floor_plan_id: 'a', model_type: 'Fen', interiors: [] },
    { floor_plan_id: 'b', model_type: ' FEN ', interiors: [] }
  ];
  assert.equal(buildComparison([source()], radar)[0].status, 'Needs Review');
  assert.equal(buildComparison([source()], [])[0].selected, false);
  assert.equal(
    buildComparison([source()], radar, [
      { sourceId: 'source-1', selected: true, targetId: 'a', create: false, interiors: [] }
    ])[0].targetId,
    'a'
  );
});
test('image checks reject SSRF, credentials, unsupported protocols and unsafe data', () => {
  for (const url of [
    'http://media.base44.com/a',
    'https://user:secret@media.base44.com/a',
    'https://media.base44.com:444/a',
    'https://127.0.0.1/a',
    'https://supabase.co.evil.example/a'
  ])
    assert.throws(() => validateImageUrl(url));
  assert.equal(validateImageUrl('https://media.base44.com/a').hostname, 'media.base44.com');
  for (const ip of [
    '127.0.0.1',
    '10.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '192.168.1.1',
    '::1',
    '::ffff:127.0.0.1',
    'fc00::1',
    '2001:db8::1',
    '2001:2::1',
    '2002:7f00:1::1',
    '3fff::1'
  ])
    assert.equal(isPublicAddress(ip), false, ip);
  assert.equal(isPublicAddress('8.8.8.8'), true);
  assert.throws(() => imageExtension(Buffer.from('<svg/>')));
});
test('Base44 starting prices and plan links are parsed without unsafe or empty replacements', () => {
  assert.deepEqual(
    modelDetailsFromBase44({
      id: 'a',
      name: 'Fen',
      price: '$474,900',
      pdf_url: 'https://example.com/plan.pdf',
      tour_url: 'https://my.matterport.com/show/?m=example'
    }),
    {
      startingPrice: 474900,
      floorPlanUrl: 'https://example.com/plan.pdf',
      tourUrl: 'https://my.matterport.com/show/?m=example'
    }
  );
  assert.deepEqual(
    modelDetailsFromBase44({
      id: 'a',
      name: 'Fen',
      price: 'unavailable',
      pdf_url: 'javascript:alert(1)',
      tour_url: 'https://user:secret@example.com/tour'
    }),
    {}
  );
});
test('PostgreSQL sync workflow', { skip: !process.env.RADAR_SYNC_TEST_DATABASE_URL }, async (t) => {
  const connectionString = process.env.RADAR_SYNC_TEST_DATABASE_URL!;
  assert.match(new URL(connectionString).pathname, /_test$/);
  const pool = new Pool({ connectionString });
  const root = await mkdtemp(path.join(tmpdir(), 'radar-sync-test-'));
  const store = new Base44ImageStore(root);
  let sources: SourcePlan[] = [source()];
  let unavailable = new Set<string>();
  let changed = false;
  const service = new Base44SyncService(
    pool,
    async () => structuredClone(sources),
    store,
    async (url) => {
      if (unavailable.has(url)) throw Error('Simulated download failure');
      return png(
        url.includes('a.png') ? 'a' : url.includes('b.png') ? (changed ? 'b-v2' : 'b') : url
      );
    }
  );
  const wait = async (id: string) => {
    for (let n = 0; n < 300; n++) {
      const job = await service.job('admin', id);
      if (job.status !== 'running') return job;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw Error('Job timeout');
  };
  const insert = async (name = 'Fen', interiors: any[] = []) =>
    (
      await pool.query(
        'INSERT INTO floor_plans(model_type,interiors) VALUES($1,$2::jsonb) RETURNING *',
        [name, JSON.stringify(interiors)]
      )
    ).rows[0];
  const prepare = async () => {
    const first = await service.preview('admin');
    return service.preview('admin', choices(first), first.id);
  };
  const reset = async () => {
    await pool.query('TRUNCATE floor_plans,base44_sync_jobs CASCADE');
    sources = [source()];
    unavailable = new Set();
    changed = false;
  };
  try {
    await pool.query(
      "CREATE TABLE IF NOT EXISTS floor_plans(floor_plan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),model_type TEXT UNIQUE NOT NULL,photo_paths JSONB NOT NULL DEFAULT '[]',updated_at TIMESTAMPTZ DEFAULT now())"
    );
    await pool.query(
      'ALTER TABLE floor_plans ADD COLUMN IF NOT EXISTS beds INT, ADD COLUMN IF NOT EXISTS baths NUMERIC(3,1), ADD COLUMN IF NOT EXISTS size NUMERIC(10,2), ADD COLUMN IF NOT EXISTS starting_price NUMERIC(12,2), ADD COLUMN IF NOT EXISTS floor_plan_url TEXT, ADD COLUMN IF NOT EXISTS tour_3d_url TEXT, ADD COLUMN IF NOT EXISTS floor_plan_pdf_path TEXT'
    );
    await t.test('upgrades legacy models safely and persists 50 photos per interior', async () => {
      const modelPhoto = '/uploads/floor-plans/model.jpg';
      const legacy = (await pool.query(
        'INSERT INTO floor_plans(model_type,photo_paths) VALUES($1,$2::jsonb) RETURNING *',
        ['Legacy', JSON.stringify([modelPhoto])]
      )).rows[0];
      await pool.query(FLOOR_PLAN_INTERIORS_SCHEMA);
      await pool.query(FLOOR_PLAN_INTERIORS_SCHEMA);
      const upgraded = (await pool.query('SELECT * FROM floor_plans WHERE floor_plan_id=$1', [legacy.floor_plan_id])).rows[0];
      assert.deepEqual(upgraded.interiors, []);
      assert.deepEqual(upgraded.photo_paths, [modelPhoto]);
      await assert.rejects(pool.query('UPDATE floor_plans SET interiors=$1 WHERE floor_plan_id=$2', ['{}', legacy.floor_plan_id]), /floor_plans_interiors_array/);
      const interiors = ['Modern', 'Classic'].map((name) => ({
        id: name.toLowerCase(), name,
        photo_paths: Array.from({ length: 50 }, (_, index) => `/uploads/floor-plans/${name}-${index}.jpg`)
      }));
      const saved = await saveFloorPlan(pool, { interiors }, legacy.floor_plan_id);
      assert.deepEqual(saved.row.interiors, interiors);
      assert.deepEqual(saved.row.photo_paths, [modelPhoto]);
      const edited = await saveFloorPlan(pool, { model_type: 'Legacy renamed' }, legacy.floor_plan_id);
      assert.deepEqual(edited.row.interiors, interiors, 'unrelated edits preserve both 50-photo galleries');
      const removed = await saveFloorPlan(pool, { interiors: [interiors[1]] }, legacy.floor_plan_id);
      assert.deepEqual(removed.removed, interiors[0].photo_paths);
      assert.deepEqual(removed.row.interiors, [interiors[1]]);
      const deleted = await deleteFloorPlan(pool, legacy.floor_plan_id);
      assert.deepEqual(new Set(deleted), new Set([modelPhoto, ...interiors[1].photo_paths]));
    });
    await pool.query(BASE44_SYNC_SCHEMA);
    await pool.query(BASE44_SYNC_SCHEMA);
    await t.test('indexed gallery lookup retains model/interior isolation against PostgreSQL', async () => {
      await reset();
      const photos = Array.from({ length: 50 }, (_, index) => `/uploads/floor-plans/fen-${index}.jpg`);
      await insert('Fén Model', [{ id: 'modern', name: 'Modern', photo_paths: photos }]);
      await insert('Birch', [{ id: 'modern', name: 'Modern', photo_paths: ['/uploads/floor-plans/birch.jpg'] }]);
      assert.deepEqual((await fetchListingMedia(pool, 'fen--model', ' MODERN ')).galleries.flatMap(group => group.photos), photos);
      assert.deepEqual((await fetchListingMedia(pool, 'fen--model', 'Classic')).galleries, []);
      assert.deepEqual((await fetchListingMedia(pool, 'Unknown', 'Modern')).galleries, []);
      await insert(' FEN--MODEL ', []);
      assert.deepEqual((await fetchListingMedia(pool, 'fen model', 'Modern')).galleries, []);
    });
    await t.test(
      'read-only preview, explicit creation consent, idempotent confirmation and permanent storage',
      async () => {
        await reset();
        const first = await service.preview('admin');
        assert.equal(first.plans[0].selected, false);
        assert.equal((await pool.query('SELECT count(*) FROM floor_plans')).rows[0].count, '0');
        assert.equal((await readdir(root)).length, 0);
        await assert.rejects(service.confirm('admin', first.id), /Select at least/);
        const preview = await service.preview('admin', choices(first), first.id);
        const [job, again] = await Promise.all([
          service.confirm('admin', preview.id),
          service.confirm('admin', preview.id)
        ]);
        assert.equal(job.id, again.id);
        const result = await wait(job.id);
        assert.equal(result.report.createdPlans, 1);
        assert.equal(result.report.createdInteriors, 1);
        assert.equal(result.report.imported, 2);
        const row = (await pool.query('SELECT * FROM floor_plans')).rows[0];
        assert.equal(row.interiors[0].photo_paths.length, 2);
        assert.deepEqual(row.photo_paths, []);
        for (const photo of row.interiors[0].photo_paths)
          assert.ok((await readFile(path.join(root, path.basename(photo)))).length);
      }
    );
    await t.test(
      'repeated sync skips duplicate content and preserves manual photos and incoming order',
      async () => {
        await reset();
        const manual = '/uploads/floor-plans/manual.png';
        await writeFile(path.join(root, 'manual.png'), png('manual'));
        await insert(' FEN ', [{ id: 'modern', name: 'Modern', photo_paths: [manual] }]);
        let preview = await prepare();
        let result = await wait((await service.confirm('admin', preview.id)).id);
        assert.equal(result.report.imported, 2);
        let row = (await pool.query('SELECT * FROM floor_plans')).rows[0];
        const photos = row.interiors[0].photo_paths;
        assert.equal(photos[0], manual);
        assert.equal(
          imageHash(await readFile(path.join(root, path.basename(photos[1])))),
          imageHash(png('a'))
        );
        preview = await prepare();
        assert.ok(preview.plans[0].interiors[0].images.every((image) => image.action === 'skip'));
        result = await wait((await service.confirm('admin', preview.id)).id);
        assert.equal(result.report.imported, 0);
        assert.equal(result.report.skipped, 2);
        row = (await pool.query('SELECT * FROM floor_plans')).rows[0];
        assert.deepEqual(row.interiors[0].photo_paths, photos);
      }
    );
    await t.test(
      'changed Base44 image appends a new version without replacing content',
      async () => {
        changed = true;
        const preview = await prepare();
        assert.equal(preview.plans[0].interiors[0].images[1].action, 'update');
        const result = await wait((await service.confirm('admin', preview.id)).id);
        assert.equal(result.report.imported, 1);
        assert.equal(
          (await pool.query('SELECT * FROM floor_plans')).rows[0].interiors[0].photo_paths.length,
          4
        );
      }
    );
    await t.test(
      'identical bytes under different URLs are skipped within the interior',
      async () => {
        await reset();
        sources = [
          {
            id: 'same',
            name: 'New',
            galleries: [
              {
                name: 'Classic',
                images: ['https://media.base44.com/a.png', 'https://media.base44.com/a.png?alias=1']
              }
            ]
          }
        ];
        const preview = await prepare();
        assert.equal(preview.plans[0].interiors[0].images[1].action, 'skip');
        const result = await wait((await service.confirm('admin', preview.id)).id);
        assert.equal(result.report.imported, 1);
        assert.equal(result.report.skipped, 1);
      }
    );
    await t.test(
      'failed downloads do not stop other images; retries are reviewed and idempotent',
      async () => {
        await reset();
        await insert();
        unavailable.add('https://media.base44.com/b.png');
        const preview = await prepare();
        const result = await wait((await service.confirm('admin', preview.id)).id);
        assert.equal(result.report.imported, 1);
        assert.equal(result.report.failures, 1);
        unavailable.clear();
        const task = await service.retry('admin', result.id);
        let prep: any;
        for (let n = 0; n < 300; n++) {
          prep = service.preparation('admin', task.id);
          if (prep.status !== 'running') break;
          await new Promise((r) => setTimeout(r, 10));
        }
        assert.equal(prep.status, 'completed');
        assert.equal(
          (await pool.query('SELECT * FROM floor_plans')).rows[0].interiors[0].photo_paths.length,
          1
        );
        const retried = await wait((await service.confirm('admin', prep.result.id)).id);
        assert.equal(retried.retryOf, result.id);
        assert.equal(retried.report.imported, 1);
        assert.equal(retried.report.skipped, 1);
      }
    );
    await t.test(
      'retrying an earlier failed image restores source order without moving manual photos',
      async () => {
        await reset();
        await insert();
        unavailable.add('https://media.base44.com/a.png');
        const preview = await prepare();
        const initial = await wait((await service.confirm('admin', preview.id)).id);
        assert.equal(initial.report.imported, 1);
        unavailable.clear();
        const task = await service.retry('admin', initial.id);
        let preparation: any;
        for (let n = 0; n < 300; n++) {
          preparation = service.preparation('admin', task.id);
          if (preparation.status !== 'running') break;
          await new Promise((r) => setTimeout(r, 10));
        }
        const result = await wait((await service.confirm('admin', preparation.result.id)).id);
        assert.equal(result.report.imported, 1);
        const photos = (await pool.query('SELECT * FROM floor_plans')).rows[0].interiors[0]
          .photo_paths;
        assert.equal(
          imageHash(await readFile(path.join(root, path.basename(photos[0])))),
          imageHash(png('a'))
        );
        assert.equal(
          imageHash(await readFile(path.join(root, path.basename(photos[1])))),
          imageHash(png('b'))
        );
      }
    );
    await t.test(
      'preview staging limits report images without blocking confirmation or other records',
      async () => {
        await reset();
        await insert();
        const limited = new Base44SyncService(
          pool,
          async () => sources,
          store,
          async (url) => png(url),
          1
        );
        try {
          const preview = await limited.preview('admin');
          assert.ok(
            preview.plans[0].interiors[0].images.every((image) => image.action === 'failed')
          );
          assert.equal(
            (await pool.query('SELECT count(*) FROM base44_photo_imports')).rows[0].count,
            '0'
          );
          const job = await limited.confirm('admin', preview.id);
          let result: any;
          for (let n = 0; n < 300; n++) {
            result = await limited.job('admin', job.id);
            if (result.status !== 'running') break;
            await new Promise((r) => setTimeout(r, 10));
          }
          assert.equal(result.report.imported, 2);
          assert.equal(result.report.failures, 0);
        } finally {
          await limited.dispose();
        }
      }
    );
    await t.test(
      'existing model price and plans update only after review and explicit confirmation',
      async () => {
        await reset();
        const target = await insert();
        await pool.query(
          'UPDATE floor_plans SET starting_price=600000,tour_3d_url=$2 WHERE floor_plan_id=$1',
          [target.floor_plan_id, 'https://example.com/old-tour']
        );
        sources = [
          {
            id: 'source-1',
            name: 'Fen',
            price: '$474,900',
            pdf_url: 'https://example.com/new-plan.pdf',
            tour_url: 'https://my.matterport.com/show/?m=new',
            galleries: []
          }
        ];
        const preview = await prepare();
        assert.equal(preview.plans[0].details?.incoming.startingPrice, 474900);
        assert.equal(preview.plans[0].details?.changes.length, 3);
        assert.equal(
          Number(
            (await pool.query('SELECT starting_price FROM floor_plans')).rows[0].starting_price
          ),
          600000
        );
        const result = await wait((await service.confirm('admin', preview.id)).id);
        assert.equal(result.report.updatedModels, 1);
        assert.equal(result.report.imported, 0);
        const saved = (await pool.query('SELECT * FROM floor_plans')).rows[0];
        assert.equal(Number(saved.starting_price), 474900);
        assert.equal(saved.floor_plan_url, 'https://example.com/new-plan.pdf');
        assert.equal(saved.tour_3d_url, 'https://my.matterport.com/show/?m=new');
        sources = [source()];
        const without = await prepare();
        await wait((await service.confirm('admin', without.id)).id);
        const retained = (await pool.query('SELECT * FROM floor_plans')).rows[0];
        assert.equal(Number(retained.starting_price), 474900);
        assert.equal(retained.tour_3d_url, saved.tour_3d_url);
      }
    );
    await t.test(
      'price changes after preview are rejected even without a timestamp change',
      async () => {
        await reset();
        await insert();
        sources[0].price = '$400,000';
        const preview = await prepare();
        await pool.query('UPDATE floor_plans SET starting_price=450000');
        await assert.rejects(service.confirm('admin', preview.id), /changed after preview/);
      }
    );
    await t.test('source and target changes invalidate confirmation', async () => {
      await reset();
      const target = await insert();
      let preview = await prepare();
      sources[0].updated_date = 'changed';
      await assert.rejects(service.confirm('admin', preview.id), /Base44 changed/);
      sources = [source()];
      preview = await prepare();
      await pool.query('UPDATE floor_plans SET updated_at=now() WHERE floor_plan_id=$1', [
        target.floor_plan_id
      ]);
      await assert.rejects(service.confirm('admin', preview.id), /changed after preview/);
    });
    await t.test('concurrent confirmations do not create duplicate models', async () => {
      await reset();
      const first = await prepare();
      const initial = await service.preview('other');
      const second = await service.preview('other', choices(initial), initial.id);
      const job = await service.confirm('admin', first.id);
      try {
        await service.confirm('other', second.id);
      } catch (error) {
        assert.match(String(error), /exists|changed/);
      }
      await wait(job.id);
      await new Promise((r) => setTimeout(r, 50));
      assert.equal((await pool.query('SELECT count(*) FROM floor_plans')).rows[0].count, '1');
    });
    await t.test(
      'worker revalidates matches again after confirmation and before writes',
      async () => {
        await reset();
        const target = await insert();
        const preview = await prepare();
        const gate = await pool.connect();
        await gate.query('BEGIN');
        await gate.query("SELECT pg_advisory_xact_lock(hashtext('radar-base44-sync'))");
        const job = await service.confirm('admin', preview.id);
        await gate.query(
          'UPDATE floor_plans SET interiors=$2::jsonb,updated_at=now() WHERE floor_plan_id=$1',
          [
            target.floor_plan_id,
            JSON.stringify([{ id: 'manual', name: 'Manual', photo_paths: [] }])
          ]
        );
        await gate.query('COMMIT');
        gate.release();
        const result = await wait(job.id);
        assert.equal(result.report.imported, 0);
        assert.equal(result.report.failures, 1);
        assert.equal(
          (await pool.query('SELECT * FROM floor_plans')).rows[0].interiors[0].name,
          'Manual'
        );
      }
    );
    await t.test('more than 20 ordered images can be imported into one interior', async () => {
      await reset();
      sources = [
        {
          id: 'many',
          name: 'Large',
          galleries: [
            {
              name: 'Modern',
              images: Array.from(
                { length: 69 },
                (_, index) => `https://media.base44.com/photo-${index}.png`
              )
            }
          ]
        }
      ];
      const preview = await prepare();
      const result = await wait((await service.confirm('admin', preview.id)).id);
      assert.equal(result.report.imported, 69);
      const images = (await pool.query('SELECT * FROM floor_plans')).rows[0].interiors[0]
        .photo_paths;
      assert.equal(images.length, 69);
      assert.equal(
        imageHash(await readFile(path.join(root, path.basename(images[68])))),
        imageHash(png('https://media.base44.com/photo-68.png'))
      );
    });
    await t.test('deselected interiors and declined new models remain untouched', async () => {
      await reset();
      await insert();
      sources = [
        source(),
        { id: 'declined', name: 'Do Not Create', galleries: [{ name: 'Classic', images: [] }] }
      ];
      const first = await service.preview('admin');
      const selections = choices(first);
      selections[1].selected = false;
      selections[1].create = false;
      sources[0].galleries = [
        { name: 'Modern', images: ['https://media.base44.com/a.png'] },
        { name: 'Excluded', images: ['https://media.base44.com/b.png'] }
      ];
      const newer = await service.preview('admin');
      const select = choices(newer);
      select[0].interiors[1].selected = false;
      select[1].selected = false;
      select[1].create = false;
      const preview = await service.preview('admin', select, newer.id);
      const result = await wait((await service.confirm('admin', preview.id)).id);
      assert.equal(result.report.imported, 1);
      const rows = (await pool.query('SELECT * FROM floor_plans')).rows;
      assert.equal(rows.length, 1);
      assert.equal(rows[0].interiors.length, 1);
      assert.equal(rows[0].interiors[0].name, 'Modern');
    });
    await t.test(
      'HTTP API enforces middleware, confirmation, input validation, and authenticated thumbnails',
      async () => {
        await reset();
        await insert();
        const app = express();
        app.use(express.json());
        const authenticate: express.RequestHandler = (req, res, next) => {
          if (!req.headers.authorization) {
            res.sendStatus(401);
            return;
          }
          (req as any).user = {
            id: req.headers.authorization === 'Bearer other' ? 'other' : 'admin',
            role: req.headers.authorization === 'Bearer reader' ? 'Agent' : 'SuperAdmin'
          };
          next();
        };
        const authorize: express.RequestHandler = (req, res, next) => {
          if (req.user?.role !== 'SuperAdmin') {
            res.sendStatus(403);
            return;
          }
          next();
        };
        app.use('/sync', createBase44SyncRouter(service, authenticate, authorize));
        const server = app.listen(0, '127.0.0.1');
        await new Promise<void>((r) => server.once('listening', r));
        const base = `http://127.0.0.1:${(server.address() as any).port}/sync`;
        const request = async (route: string, body?: unknown, token = 'admin') =>
          fetch(base + route, {
            method: body === undefined ? 'GET' : 'POST',
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              'Content-Type': 'application/json'
            },
            ...(body === undefined ? {} : { body: JSON.stringify(body) })
          });
        try {
          assert.equal((await request('/prepare', {}, '')).status, 401);
          assert.equal((await request('/prepare', {}, 'reader')).status, 403);
          assert.equal((await request('/jobs/not-a-uuid')).status, 400);
          assert.equal((await request('/confirm', { confirmed: false })).status, 400);
          assert.equal((await request('/prepare', { choices: [{ sourceId: 'x' }] })).status, 400);
          const started = await request('/prepare', {});
          assert.equal(started.status, 202);
          const task: any = await started.json();
          let prepared: any;
          for (let n = 0; n < 300; n++) {
            prepared = await (await request(`/preparations/${task.id}`)).json();
            if (prepared.status !== 'running') break;
            await new Promise((r) => setTimeout(r, 10));
          }
          assert.equal(prepared.status, 'completed');
          assert.equal((await request(`/preparations/${task.id}`, undefined, 'other')).status, 404);
          const preview = prepared.result;
          const image = await request(
            `/previews/${preview.id}/image?source=source-1&interior=gallery-0&image=0-0`
          );
          assert.equal(image.status, 200);
          assert.equal(image.headers.get('cache-control'), 'no-store');
          assert.match(image.headers.get('content-type') || '', /image\/png/);
          assert.equal((await request('/confirm', { previewId: preview.id })).status, 400);
          assert.equal(
            (await pool.query('SELECT count(*) FROM base44_photo_imports')).rows[0].count,
            '0'
          );
          const confirmation = await request('/confirm', {
            previewId: preview.id,
            confirmed: true
          });
          assert.equal(confirmation.status, 202);
          const job: any = await confirmation.json();
          await wait(job.id);
          assert.equal((await request(`/jobs/${job.id}`, undefined, 'other')).status, 404);
          assert.equal((await request(`/jobs/${job.id}`)).status, 200);
        } finally {
          server.closeAllConnections();
          await new Promise<void>((r) => server.close(() => r()));
        }
      }
    );
    await t.test(
      'manual floor-plan edits preserve interior photos and share normalized-name checks',
      async () => {
        await reset();
        const original = [
          { id: 'modern', name: 'Modern', photo_paths: ['/uploads/floor-plans/manual.png'] }
        ];
        const target = await insert('Fen', original);
        await assert.rejects(saveFloorPlan(pool, { model_type: ' FÉN ' }), /already exists/);
        const updated = await saveFloorPlan(pool, { beds: 4 }, target.floor_plan_id);
        assert.equal(updated.row.beds, 4);
        assert.deepEqual(updated.row.interiors, original);
        assert.deepEqual(updated.removed, []);
        const removed = await deleteFloorPlan(pool, target.floor_plan_id);
        assert.deepEqual(removed, ['/uploads/floor-plans/manual.png']);
      }
    );
    await t.test(
      'manual creation racing synchronization cannot create a case-variant duplicate',
      async () => {
        await reset();
        const preview = await prepare();
        const gate = await pool.connect();
        await gate.query('BEGIN');
        await gate.query("SELECT pg_advisory_xact_lock(hashtext('radar-base44-sync'))");
        const manual = saveFloorPlan(pool, { model_type: ' FEN ' }).then(
          (value) => ({ value }),
          (error) => ({ error })
        );
        const job = await service.confirm('admin', preview.id);
        await gate.query('COMMIT');
        gate.release();
        await manual;
        await wait(job.id);
        assert.equal((await pool.query('SELECT count(*) FROM floor_plans')).rows[0].count, '1');
      }
    );
    await t.test('preview image and job access are isolated by owner', async () => {
      const preview = await prepare();
      await assert.rejects(service.confirm('intruder', preview.id), /unavailable/);
      await assert.rejects(
        service.image('intruder', preview.id, 'source-1', 'gallery-0', '0-0'),
        /unavailable/
      );
      const row = (await pool.query('SELECT job_id FROM base44_sync_jobs LIMIT 1')).rows[0];
      await assert.rejects(service.job('intruder', row.job_id), /not found/);
    });
    await t.test('a Radar match created after preview prevents duplicate creation', async () => {
      await reset();
      const preview = await prepare();
      await insert('FEN');
      await assert.rejects(service.confirm('admin', preview.id), /now exists/);
    });
  } finally {
    await service.dispose();
    await pool.end();
    await rm(root, { recursive: true, force: true });
  }
});

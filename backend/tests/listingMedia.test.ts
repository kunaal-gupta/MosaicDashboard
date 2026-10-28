import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, symlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {
  fetchListingMedia,
  resolveListingMedia,
  resolveModelMedia,
  ListingThumbnails
} from '../services/listingMedia.js';

test('listing galleries match normalized model names, preserve interior order and omit unsafe paths', () => {
  const rows = [
    {
      model_type: 'Florence',
      photo_paths: [
        '/uploads/floor-plans/model.jpg',
        '/uploads/floor-plans/model.jpg',
        'https://untrusted.example/image.jpg'
      ],
      interiors: [
        {
          id: 'modern',
          name: 'Modern',
          photo_paths: ['/uploads/floor-plans/one.jpg', '/uploads/floor-plans/two.png']
        },
        { id: 'classic', name: 'Classic', photo_paths: [] }
      ],
      tour_3d_url: 'https://my.matterport.com/show/?m=example',
      floor_plan_url: '/uploads/model-defaults/plan.pdf'
    }
  ];
  const result = resolveListingMedia(rows, ' FLÓRENCE ', ' modern ');
  assert.equal(result.galleries.length, 1);
  assert.equal(result.galleries[0].title, 'Modern');
  assert.deepEqual(result.galleries[0].photos, [
    '/uploads/floor-plans/one.jpg',
    '/uploads/floor-plans/two.png'
  ]);
  assert.equal(resolveModelMedia(rows, 'Florence').galleries.length, 2);
  assert.deepEqual(resolveListingMedia(rows, 'Florence').galleries, []);
  assert.deepEqual(resolveListingMedia(rows, 'Florence', 'Unknown').galleries, []);
  assert.deepEqual(resolveListingMedia(rows, 'Wrong model', 'Modern').galleries, []);
  assert.equal(result.floorPlanUrl, '/uploads/model-defaults/plan.pdf');
  assert.match(result.tourUrl!, /^https:/);
});
test('unknown or ambiguous models do not receive unrelated photos or unsafe links', () => {
  assert.deepEqual(resolveListingMedia([], 'Unknown').galleries, []);
  assert.deepEqual(
    resolveListingMedia([{ model_type: 'Fen' }, { model_type: ' FEN ' }], 'Fen').galleries,
    []
  );
  const result = resolveListingMedia(
    [
      {
        model_type: 'Fen',
        tour_3d_url: 'javascript:alert(1)',
        floor_plan_url: 'https://user:secret@example.com/plan'
      }
    ],
    'Fen'
  );
  assert.equal(result.tourUrl, undefined);
  assert.equal(result.floorPlanUrl, undefined);
});
test('thumbnails are resized WebP derivatives, cached once, and never alter originals', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'radar-thumbnail-test-'));
  try {
    const original = path.join(root, 'photo.jpg');
    await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#bcd3d0' } })
      .jpeg()
      .toFile(original);
    const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
    const before = digest(await readFile(original));
    const store = new ListingThumbnails(root);
    const [first, second] = await Promise.all([
      store.get('/uploads/floor-plans/photo.jpg', 480),
      store.get('/uploads/floor-plans/photo.jpg', 480)
    ]);
    assert.equal(first, second);
    const metadata = await sharp(first).metadata();
    assert.equal(metadata.format, 'webp');
    assert.equal(metadata.width, 480);
    assert.equal(metadata.height, 320);
    assert.equal(digest(await readFile(original)), before);
    assert.equal(
      (await readdir(path.join(root, '.thumbnails'))).filter((name) => name.endsWith('.webp'))
        .length,
      1
    );
    await assert.rejects(store.get('/uploads/floor-plans/../../.env', 480));
    await assert.rejects(store.get('/uploads/floor-plans/photo.jpg', 9000));
    if (process.platform !== 'win32') {
      await symlink(original, path.join(root, 'link.jpg'));
      await assert.rejects(store.get('/uploads/floor-plans/link.jpg', 480));
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('properties never receive other interiors or unassigned model photos', () => {
  const rows = [
    {
      model_type: 'Fen',
      photo_paths: ['/uploads/floor-plans/model.jpg'],
      interiors: [
        { id: 'a', name: 'Modern', photo_paths: ['/uploads/floor-plans/modern.jpg'] },
        { id: 'b', name: 'Classic', photo_paths: ['/uploads/floor-plans/classic.jpg'] }
      ]
    }
  ];
  assert.deepEqual(
    resolveListingMedia(rows, 'fen', 'CLASSIC').galleries.flatMap((group) => group.photos),
    ['/uploads/floor-plans/classic.jpg']
  );
  assert.deepEqual(resolveListingMedia(rows, 'fen', '').galleries, []);
  rows[0].interiors.push({
    id: 'c',
    name: ' modern ',
    photo_paths: ['/uploads/floor-plans/ambiguous.jpg']
  });
  assert.deepEqual(resolveListingMedia(rows, 'fen', 'Modern').galleries, []);
  rows[0].interiors[2].photo_paths = [];
  assert.deepEqual(resolveListingMedia(rows, 'fen', 'Modern').galleries, []);
});


test('property photos match the model first, then only its interior, including 50-photo packages', () => {
  const makeModel = (model: string) => ({
    model_type: model,
    photo_paths: [`/uploads/floor-plans/${model}-model.jpg`],
    interiors: ['Modern', 'Classic'].map(name => ({
      id: `${model}-${name}`, name,
      photo_paths: Array.from({ length: 50 }, (_, index) => `/uploads/floor-plans/${model}-${name}-${index}.jpg`)
    }))
  });
  const rows = [makeModel('Fen'), makeModel('Birch')];
  for (const [modelIndex, model] of ['Fen', 'Birch'].entries()) {
    for (const [interiorIndex, interior] of ['Modern', 'Classic'].entries()) {
      const result = resolveListingMedia(rows, ` ${model.toUpperCase()} `, ` ${interior.toLowerCase()} `);
      assert.deepEqual(result.galleries.flatMap(group => group.photos), rows[modelIndex].interiors[interiorIndex].photo_paths);
      assert.equal(result.galleries.length, 1);
      assert.equal(result.galleries[0].kind, 'interior');
    }
  }
  for (const [model, interior] of [['Fen', 'Unknown'], ['Unknown', 'Modern'], ['Fen', ''], ['', 'Modern']]) {
    assert.deepEqual(resolveListingMedia(rows, model, interior).galleries, []);
  }
  assert.deepEqual(resolveListingMedia([...rows, makeModel(' fen ')], 'Fen', 'Modern').galleries, []);
});


test('gallery lookup loads only names before fetching the unique model by primary key', async () => {
  const queries: string[] = [];
  const selected = { model_type: 'Fén Model', photo_paths: ['/uploads/floor-plans/model.jpg'], interiors: [
    { id: 'modern', name: 'Modern', photo_paths: ['/uploads/floor-plans/match.jpg'] },
    { id: 'classic', name: 'Classic', photo_paths: ['/uploads/floor-plans/other.jpg'] }
  ] };
  const pool = { query: async (sql: string, values?: unknown[]) => {
    queries.push(sql);
    if (!values) {
      assert.doesNotMatch(sql, /photo_paths|interiors/);
      return { rows: [{ floor_plan_id: 'fen', model_type: 'Fén Model' }, { floor_plan_id: 'birch', model_type: 'Birch' }] };
    }
    assert.match(sql, /WHERE floor_plan_id = \$1/);
    assert.deepEqual(values, ['fen']);
    return { rows: [selected] };
  } } as unknown as Parameters<typeof fetchListingMedia>[0];
  const media = await fetchListingMedia(pool, ' FEN--MODEL ', 'modern');
  assert.deepEqual(media.galleries.flatMap(group => group.photos), ['/uploads/floor-plans/match.jpg']);
  assert.equal(queries.length, 2);
});

test('unknown and ambiguous model names never load photo collections', async () => {
  for (const rows of [[], [{ floor_plan_id: 'a', model_type: 'Fen' }, { floor_plan_id: 'b', model_type: ' FÉN ' }]]) {
    let queries = 0;
    const pool = { query: async (sql: string) => {
      queries++;
      assert.doesNotMatch(sql, /photo_paths|interiors/);
      return { rows };
    } } as unknown as Parameters<typeof fetchListingMedia>[0];
    assert.deepEqual((await fetchListingMedia(pool, 'Fen', 'Modern')).galleries, []);
    assert.equal(queries, 1);
  }
});

test('optimized previews reduce large-photo payloads and concurrent requests reuse derivatives', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'radar-photo-performance-'));
  try {
    const pixels = Buffer.alloc(2400 * 1600 * 3);
    let seed = 12345;
    for (let i = 0; i < pixels.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; pixels[i] = seed >>> 24; }
    const original = await sharp(pixels, { raw: { width: 2400, height: 1600, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
    await Promise.all(['a', 'b', 'c', 'd'].map(name => sharp(original).toFile(path.join(root, `${name}.jpg`))));
    const store = new ListingThumbnails(root);
    let peakJobs = 0;
    const watch = setInterval(() => {
      const counts = sharp.counters();
      peakJobs = Math.max(peakJobs, counts.queue + counts.process);
    }, 1);
    let results: string[];
    try {
      results = await Promise.all(['a', 'b', 'c', 'd', 'a', 'b'].map(name => store.get(`/uploads/floor-plans/${name}.jpg`, 480)));
    } finally { clearInterval(watch); }
    assert(peakJobs <= 2, 'cold-cache requests must not flood the image processor');
    assert.equal(results[0], results[4]);
    assert.equal(results[1], results[5]);
    const preview = await readFile(results[0]);
    assert(preview.length < original.length / 3, 'tile derivatives should be much smaller than originals');
    assert.equal((await sharp(preview).metadata()).width, 480);
    assert.equal((await readdir(path.join(root, '.thumbnails'))).filter(name => name.endsWith('.webp')).length, 4);
    console.log(`Photo fixture: original ${original.length} bytes; 480px WebP ${preview.length} bytes (${Math.round(100 * (1 - preview.length / original.length))}% smaller)`);
  } finally { await rm(root, { recursive: true, force: true }); }
});

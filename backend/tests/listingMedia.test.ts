import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, symlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { resolveListingMedia, ListingThumbnails } from '../services/listingMedia.js';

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
  const result = resolveListingMedia(rows, ' FLÓRENCE ');
  assert.equal(result.galleries.length, 2);
  assert.deepEqual(result.galleries[0].photos, ['/uploads/floor-plans/model.jpg']);
  assert.equal(result.galleries[1].title, 'Modern');
  assert.deepEqual(result.galleries[1].photos, [
    '/uploads/floor-plans/one.jpg',
    '/uploads/floor-plans/two.png'
  ]);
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

import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { uploadFloorPlanPhotos } from '../../components/api/adminData.js';

const files = () => Array.from({ length: 50 }, (_, index) =>
  new File([new Uint8Array([255, 216, 255])], `photo-${index}.jpg`, { type: 'image/jpeg' })
);

function mockStorage(t: TestContext) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => 'test-session' }
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
}

test('a 50-photo selection uploads in bounded batches and retains source order', async t => {
  mockStorage(t);
  const batches: number[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, '/api/admin-data/floor-plans/photos');
    assert.equal(init.method, 'POST');
    assert.equal((init.headers as Record<string, string>).Authorization, 'Bearer test-session');
    const photos = (init.body as FormData).getAll('photos') as File[];
    batches.push(photos.length);
    return Response.json({ photos: photos.map(photo => `/uploads/floor-plans/${photo.name}`) });
  });
  const result = await uploadFloorPlanPhotos(files());
  assert.deepEqual(batches, [20, 20, 10]);
  assert.deepEqual(result.photos, files().map(photo => `/uploads/floor-plans/${photo.name}`));
});

test('a failed batch rejects the save and stops subsequent uploads', async t => {
  mockStorage(t);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return calls === 1
      ? Response.json({ photos: ['/uploads/floor-plans/first.jpg'] })
      : Response.json({ error: 'Upload unavailable' }, { status: 503 });
  });
  await assert.rejects(uploadFloorPlanPhotos(files()), /Upload unavailable/);
  assert.equal(calls, 2);
});

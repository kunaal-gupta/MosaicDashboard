import test from 'node:test';
import assert from 'node:assert/strict';
import { interiorPhotoPaths, normalizeFloorPlanInteriors, removedFloorPlanPhotos } from '../services/floorPlanInteriors.js';

const photo = (name: string) => `/uploads/floor-plans/${name}.jpg`;
test('persists multiple named interiors with independent multi-photo collections', () => {
  const interiors = [
    { id: 'modern', name: ' Modern ', photo_paths: [photo('a'), photo('b')] },
    { id: 'classic', name: 'Classic', photo_paths: [photo('c'), photo('d')] }
  ];
  const result = normalizeFloorPlanInteriors(JSON.stringify(interiors));
  assert.equal(result[0].name, 'Modern');
  assert.deepEqual(result[0].photo_paths, [photo('a'), photo('b')]);
  assert.deepEqual(result[1].photo_paths, [photo('c'), photo('d')]);
  assert.deepEqual(interiorPhotoPaths(result), [photo('a'), photo('b'), photo('c'), photo('d')]);
});
test('old models start without interiors and interiors may have no photos', () => {
  assert.deepEqual(normalizeFloorPlanInteriors(undefined), []);
  assert.deepEqual(normalizeFloorPlanInteriors([{ id: 'new', name: 'New', photo_paths: [] }])[0].photo_paths, []);
});
test('rejects malformed data, unnamed interiors and duplicate names or IDs', () => {
  for (const value of [null, {}, '{', [{ id: 'a', name: '', photo_paths: [] }],
    [{ id: 'a', name: 'Modern', photo_paths: [] }, { id: 'b', name: ' modern ', photo_paths: [] }],
    [{ id: 'a', name: 'Modern', photo_paths: [] }, { id: 'a', name: 'Classic', photo_paths: [] }]]) {
    assert.throws(() => normalizeFloorPlanInteriors(value));
  }
});
test('rejects external URLs, traversal and non-photo values', () => {
  for (const path of ['https://example.com/photo.jpg', '/uploads/floor-plans/../secret', '/uploads/users/photo.jpg', 123]) {
    assert.throws(() => normalizeFloorPlanInteriors([{ id: 'a', name: 'Modern', photo_paths: [path] }]));
  }
});
test('enforces per-interior photo limits and deduplicates stored paths', () => {
  assert.throws(() => normalizeFloorPlanInteriors([{ id: 'a', name: 'Modern', photo_paths: Array(501).fill(photo('a')) }]));
  assert.deepEqual(normalizeFloorPlanInteriors([{ id: 'a', name: 'Modern', photo_paths: [photo('a'), photo('a')] }])[0].photo_paths, [photo('a')]);
});
test('removing one interior leaves the other photo collection unchanged', () => {
  const original = [{ id: 'a', name: 'Modern', photo_paths: [photo('a')] }, { id: 'b', name: 'Classic', photo_paths: [photo('b'), photo('c')] }];
  const edited = normalizeFloorPlanInteriors(original.filter(item => item.id !== 'a'));
  assert.deepEqual(interiorPhotoPaths(edited), [photo('b'), photo('c')]);
  assert.deepEqual(original[0].photo_paths, [photo('a')]);
});

test('cleanup deletes only photos unused by both the model and remaining interiors', () => {
  const previous = { photos: [photo('model'), photo('shared')], interiors: [
    { id: 'a', name: 'Modern', photo_paths: [photo('removed'), photo('shared')] },
    { id: 'b', name: 'Classic', photo_paths: [photo('retained')] }
  ] };
  const next = { photos: [photo('model')], interiors: [
    { id: 'b', name: 'Classic', photo_paths: [photo('retained'), photo('shared')] }
  ] };
  assert.deepEqual(removedFloorPlanPhotos(previous, next), [photo('removed')]);
  assert.deepEqual(removedFloorPlanPhotos(previous, { photos: [], interiors: [] }).sort(), [photo('model'), photo('shared'), photo('removed'), photo('retained')].sort());
});

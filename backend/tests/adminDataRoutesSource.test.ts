import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const routeSourceUrl = new URL('../routes/adminDataRoutes.ts', import.meta.url);

test('floor-plan photo helpers are imported instead of redeclared in the admin route', async () => {
  const source = await readFile(fileURLToPath(routeSourceUrl), 'utf8');

  assert.match(source, /from ['"]\.\.\/services\/floorPlanPhotoService\.js['"]/);
  assert.doesNotMatch(source, /const\s+floorPlanPhotoDirectory\s*=/);
  assert.doesNotMatch(source, /const\s+floorPlanPhotoUpload\s*=/);
  assert.doesNotMatch(source, /const\s+deleteFloorPlanPhotoFiles\s*=/);
});

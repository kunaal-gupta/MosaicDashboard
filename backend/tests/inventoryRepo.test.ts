import assert from 'node:assert/strict';
import test from 'node:test';
import { getInventorySectionFilters } from '../repos/inventoryQueryFilters.js';

test('analytics query returns the complete non-inventory history without a 90-day cutoff', () => {
  const { sectionFilter, recencyFilter } = getInventorySectionFilters('analytics');

  assert.match(sectionFilter, /p\.is_our_inventory IS NOT TRUE/);
  assert.equal(recencyFilter, '');
});

test('inventory query retains its recent-sale guard', () => {
  const { sectionFilter, recencyFilter } = getInventorySectionFilters('inventory');

  assert.match(sectionFilter, /p\.is_our_inventory IS TRUE/);
  assert.match(recencyFilter, /t\.sold_date IS NULL/);
  assert.match(recencyFilter, /INTERVAL '90 days'/);
});

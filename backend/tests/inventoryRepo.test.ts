import assert from 'node:assert/strict';
import test from 'node:test';
import { getInventorySectionFilters } from '../repos/inventoryQueryFilters.js';

test('analytics query prefers the rolling 90-day window', () => {
  const { sectionFilter, recencyFilter } = getInventorySectionFilters('analytics');

  assert.match(sectionFilter, /p\.is_our_inventory IS NOT TRUE/);
  assert.match(recencyFilter, /t\.sold_date IS NULL/);
  assert.match(recencyFilter, /MAX\(latest_analytics\.sold_date\) >= CURRENT_DATE - INTERVAL '90 days'/);
  assert.match(recencyFilter, /THEN CURRENT_DATE - INTERVAL '90 days'/);
});

test('analytics query falls back to the latest available three calendar months', () => {
  const { recencyFilter } = getInventorySectionFilters('analytics');

  assert.match(recencyFilter, /date_trunc\('month', MAX\(latest_analytics\.sold_date\)\) - INTERVAL '2 months'/);
  assert.match(recencyFilter, /analytics_property\.is_our_inventory IS NOT TRUE/);
  assert.match(recencyFilter, /ORDER BY analytics_transaction\.updated_on DESC, analytics_transaction\.transaction_id DESC/);
});

test('inventory query retains its recent-sale guard', () => {
  const { sectionFilter, recencyFilter } = getInventorySectionFilters('inventory');

  assert.match(sectionFilter, /p\.is_our_inventory IS TRUE/);
  assert.match(recencyFilter, /t\.sold_date IS NULL/);
  assert.match(recencyFilter, /INTERVAL '90 days'/);
});

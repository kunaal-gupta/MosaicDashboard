import assert from 'node:assert/strict';
import test from 'node:test';
import { getInventorySectionFilters } from '../repos/inventoryQueryFilters.js';

test('analytics query always includes the rolling 90-day window', () => {
  const { sectionFilter, recencyFilter } = getInventorySectionFilters('analytics');

  assert.match(sectionFilter, /p\.is_our_inventory IS NOT TRUE/);
  assert.match(recencyFilter, /t\.sold_date IS NULL/);
  assert.match(recencyFilter, /SELECT LEAST\(/);
  assert.match(recencyFilter, /CURRENT_DATE - INTERVAL '90 days'/);
});

test('analytics query supplements sparse recent data with the latest three data-bearing months', () => {
  const { recencyFilter } = getInventorySectionFilters('analytics');

  assert.match(recencyFilter, /SELECT DISTINCT date_trunc\('month', latest_analytics\.sold_date\) AS sold_month/);
  assert.match(recencyFilter, /ORDER BY sold_month DESC/);
  assert.match(recencyFilter, /LIMIT 3/);
  assert.match(recencyFilter, /COALESCE\(MIN\(recent_month\.sold_month\), CURRENT_DATE - INTERVAL '90 days'\)/);
  assert.match(recencyFilter, /analytics_property\.is_our_inventory IS NOT TRUE/);
  assert.match(recencyFilter, /ORDER BY analytics_transaction\.updated_on DESC, analytics_transaction\.transaction_id DESC/);
});

test('inventory query retains its recent-sale guard', () => {
  const { sectionFilter, recencyFilter } = getInventorySectionFilters('inventory');

  assert.match(sectionFilter, /p\.is_our_inventory IS TRUE/);
  assert.match(recencyFilter, /t\.sold_date IS NULL/);
  assert.match(recencyFilter, /INTERVAL '90 days'/);
});

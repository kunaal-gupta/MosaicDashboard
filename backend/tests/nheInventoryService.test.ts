import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { filterNheInventory, isQuickPossession, NHE_INVENTORY_QUERY } from '../services/nheInventoryService.js';

test('quick possession requires stages 15–20, regardless of builder or old labels', () => {
  for (let stage = 1; stage <= 21; stage++) {
    assert.equal(isQuickPossession(`Quick Possession: Stage ${stage}`), stage >= 15 && stage <= 20);
    assert.equal(isQuickPossession(`Under Construction: Stage ${stage}`), false);
  }
  assert.equal(isQuickPossession(' quick possession: stage 15 '), true);
  for (const value of [null, undefined, '', 'Ready now', 'within 90 days', 'within 6 months', '2026-11-15', 'Move-In Ready', 'Quick Possession', 'Quick Possession: Stage 150']) {
    assert.equal(isQuickPossession(value), false);
  }
});

test('tags every builder using possession while retaining current listing status and promotional values', () => {
  const rows = filterNheInventory([
    { property_id: 'rohit-stage15', property_builder: 'Rohit Homes', current_status: 'Active', current_list_price: '490000', list_price: '510000', status: 'Sold', previous_list_price: '510000', possession: 'Quick Possession: Stage 15' },
    { property_id: 'other-stage20', property_builder: 'Other Builder', current_status: 'Pending', current_list_price: '600000', previous_list_price: null, possession: 'Quick Possession: Stage 20' },
    { property_id: 'rohit-stage14', property_builder: 'Rohit Homes', current_status: 'Active', current_list_price: '500000', previous_list_price: '500000', possession: 'Under Construction: Stage 14' },
    { property_id: 'legacy', current_status: 'Active', current_list_price: '470000', previous_list_price: '500000', possession: 'Ready now or within 6 months' },
    { property_id: 'blank', current_status: 'Active', current_list_price: '450000', possession: null, possession_buildbase: 'Quick Possession: Stage 20' },
    { property_id: 'sold', current_status: 'Sold', current_list_price: '600000', possession: 'Quick Possession: Stage 20' }
  ]);
  assert.deepEqual(rows.map(row => [row.property_id, row.isQuickPossesion]), [
    ['rohit-stage15', true], ['other-stage20', true], ['rohit-stage14', false], ['legacy', false], ['blank', false]
  ]);
  assert.equal(rows[0].list_price, 490000);
  assert.equal(rows[0].status, 'Active');
  assert.equal(rows[0].promotion_price_delta, -20000);
  assert.equal(rows[0].isPromotional, true);
  assert.equal(rows[2].isPromotional, false);
  assert.equal(rows[3].isPromotional, true);
  assert.ok(!('current_list_price' in rows[0]));
  assert.ok(!('current_status' in rows[0]));
  assert.ok(!('previous_list_price' in rows[0]));
});

test('NHE query prefers live possession and falls back to Buildbase only when blank', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE properties (property_id TEXT PRIMARY KEY, possession TEXT, possession_buildbase TEXT, is_hidden BOOLEAN);
      CREATE TABLE transactions (transaction_id TEXT PRIMARY KEY, property_id TEXT, list_price NUMERIC, status TEXT, updated_on TIMESTAMP);
      CREATE TABLE buildbase_inventory_export (property_id TEXT, possession TEXT, list_price NUMERIC, status TEXT);
      INSERT INTO properties VALUES ('p1', NULL, 'Ready now', false);
      INSERT INTO transactions VALUES ('t1', 'p1', 490000, 'Active', now());
      INSERT INTO buildbase_inventory_export VALUES ('p1', 'Ready now', 500000, 'Sold');
    `);
    const read = async () => filterNheInventory((await db.query<Record<string, unknown>>(NHE_INVENTORY_QUERY)).rows);
    let rows = await read();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].possession, 'Ready now');
    assert.equal(rows[0].isQuickPossesion, false);
    assert.equal(rows[0].list_price, 490000);
    assert.equal(rows[0].status, 'Active');
    await db.exec(`UPDATE properties SET possession = 'Quick Possession: Stage 15'`);
    rows = await read();
    assert.equal(rows[0].possession, 'Quick Possession: Stage 15');
    assert.equal(rows[0].isQuickPossesion, true);
    await db.exec(`UPDATE properties SET possession = 'Under Construction: Stage 14'`);
    assert.equal((await read())[0].isQuickPossesion, false);
    await db.exec(`UPDATE properties SET possession = '   '`);
    assert.equal((await read())[0].possession, 'Ready now');
    await db.exec(`UPDATE properties SET possession_buildbase = 'Quick Possession: Stage 20'`);
    rows = await read();
    assert.equal(rows[0].possession, 'Quick Possession: Stage 20');
    assert.equal(rows[0].isQuickPossesion, true);
    await db.exec(`UPDATE properties SET possession_buildbase = '   '`);
    rows = await read();
    assert.equal(rows[0].possession, null);
    assert.equal(rows[0].isQuickPossesion, false);
    await db.exec(`UPDATE properties SET is_hidden = true`);
    assert.deepEqual(await read(), []);
    await db.exec(`UPDATE properties SET is_hidden = false; UPDATE transactions SET status = 'Sold'`);
    assert.deepEqual(await read(), []);
  } finally { await db.close(); }
});

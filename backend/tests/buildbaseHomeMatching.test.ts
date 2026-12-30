import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { findHomeOnLot } from '../services/homeAddress.js';

test('finds a home by address before falling back to a record without one', () => {
  const homes = [{ address: '46 Cheval Close' }, { address: '46 CUDDIE DR NW' }];
  assert.equal(findHomeOnLot(homes, '46 Cuddie Drive'), homes[1]);
  assert.equal(findHomeOnLot(homes, '50 Cuddie Drive'), undefined);
  const blank = { address: 'TBD' };
  assert.equal(findHomeOnLot([homes[0], blank], '46 Cuddie Drive'), blank);
});

test('syncs two homes on one lot without overwriting either', async () => {
  const db = new PGlite();
  const query = async (sql: string, params?: any[]) => params?.length ? db.query(sql, params) : (await db.exec(sql)).at(-1);
  // Replace the connection before db.js opens one, so no real database is used.
  mock.method(pg.Pool.prototype, 'query', query as any);
  mock.method(pg.Pool.prototype, 'connect', (async () => ({ query, release() {} })) as any);
  try {
    const { applyBuildbasePreviewRows, normalizeBuildbaseRows } = await import('../services/buildbaseSyncService.js');
    const columns = `property_builder TEXT, property_class TEXT, building_type TEXT, block_lot TEXT, legal_plan TEXT, community TEXT, address TEXT,
      garage_type TEXT, beds NUMERIC, baths NUMERIC, size NUMERIC, flooring TEXT, interiors TEXT, condo_fees NUMERIC, possession TEXT, property_style TEXT,
      model TEXT, den_level TEXT, separate_entrance BOOLEAN, landscaped BOOLEAN, basement TEXT, zero_lot_line BOOLEAN, floor_plan_url TEXT, is_our_inventory BOOLEAN`;
    const sale = 'status TEXT, list_price NUMERIC, sold_price NUMERIC, sold_date TIMESTAMP, updated_on TIMESTAMP DEFAULT now(), mls_source TEXT';
    await db.exec(`
      CREATE TABLE properties (property_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), ${columns}, possession_buildbase TEXT, added_date TIMESTAMP DEFAULT clock_timestamp());
      CREATE TABLE transactions (transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), property_id UUID, dom INTEGER, mls_number TEXT, ${sale});
      CREATE TABLE buildbase_inventory_export (property_id UUID, ${columns}, ${sale});
      CREATE TABLE floor_plans (model_type TEXT);
      CREATE TABLE buildbase_sync_batches (batch_id SERIAL, applied_by_user_id TEXT, applied_by_email TEXT, summary JSONB);
      CREATE TABLE buildbase_sync_events (event_type TEXT, event_status TEXT, user_id TEXT, user_email TEXT, user_role TEXT, details JSONB);
      INSERT INTO properties (property_id, community, block_lot, address, is_our_inventory, added_date) VALUES
        ('00000000-0000-0000-0000-000000000001', 'Cambrian', '10-12', '46 Cuddie Drive', true, '2026-01-01'),
        ('00000000-0000-0000-0000-000000000002', 'Cambrian', '10-12', '46 Cheval Close', true, '2026-12-01');
      INSERT INTO transactions (property_id, status, list_price) SELECT property_id, 'Active', 484900 FROM properties;`);

    // Both BuildBase communities become Cambrian on Radar, so their lot numbers can collide.
    const community = (communityName: string, listings: Array<[string, number]>) => ({ communityName, quickPossessionLists: [{
      listings: listings.map(([address, listPrice]) => ({ unitNo: '10-12', address, listPrice, saleStatus: 'Available' })) }],
      subAreaWithSubAreaImages: { subAreaDetails: { name: 'Cambrian' } } });
    const payload = { communityListings: [
      community('Cambrian Duplexes', [['46 Cuddie Drive', 450000], ['46 Cuddie Drive', 455000]]),
      community('Cambrian ZLL', [['48 Cuddie Drive', 460000]]),
    ] };
    const rows = await normalizeBuildbaseRows(payload as any);
    assert.deepEqual(rows.map(row => [row.property.address, row.existingPropertyId]),
      [['46 Cuddie Drive', '00000000-0000-0000-0000-000000000001'], ['48 Cuddie Drive', null]]);

    const read = async () => (await db.query<any>(`SELECT p.address, t.list_price::int AS price FROM properties p JOIN LATERAL
      (SELECT list_price FROM transactions WHERE property_id = p.property_id ORDER BY updated_on DESC LIMIT 1) t ON true ORDER BY p.address`)).rows;
    const expected = [{ address: '46 Cheval Close', price: 484900 }, { address: '46 Cuddie Drive', price: 455000 }, { address: '48 Cuddie Drive', price: 460000 }];
    const { summary } = await applyBuildbasePreviewRows(rows);
    assert.deepEqual([summary.propertiesUpdated, summary.propertiesInserted], [1, 1]);
    assert.deepEqual(await read(), expected);
    // A repeat sync settles on the same three homes.
    assert.equal((await applyBuildbasePreviewRows(await normalizeBuildbaseRows(payload as any))).summary.propertiesInserted, 0);
    assert.deepEqual(await read(), expected);
  } finally {
    mock.restoreAll();
    await db.close();
  }
});

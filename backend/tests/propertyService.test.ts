import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';

test('saves every edited field and lets different homes share a lot', async () => {
  const db = new PGlite();
  const query = async (sql: string, params?: any[]) => params?.length ? db.query(sql, params) : (await db.exec(sql)).at(-1);
  mock.method(pg.Pool.prototype, 'query', query as any);
  try {
    const { PropertyService } = await import('../services/propertyService.js');
    await db.exec(`
      CREATE TABLE properties (property_id UUID PRIMARY KEY, community TEXT, address TEXT, property_builder TEXT, year_built INT, property_class TEXT,
        building_type TEXT, property_style TEXT, model TEXT, block_lot TEXT, legal_plan TEXT, occupancy TEXT, condo_fees NUMERIC, c_dom INT, dom INT,
        flooring TEXT, interiors TEXT, appliances_included BOOLEAN, jr_high_school TEXT, sr_high_school TEXT, garage_type TEXT, beds INT, baths NUMERIC,
        size NUMERIC, floors INT, basement TEXT, basement_dev TEXT, separate_entrance BOOLEAN, possession TEXT, possession_buildbase TEXT, landscaped TEXT,
        den_level TEXT, zero_lot_line BOOLEAN, floor_plan_url TEXT, added_date TIMESTAMP, is_our_inventory BOOLEAN, is_hidden BOOLEAN, listing_notes TEXT);
      CREATE TABLE transactions (transaction_id UUID, property_id UUID, status TEXT, dom INT, mls_number TEXT, mls_source TEXT, list_price NUMERIC,
        sold_price NUMERIC, sold_date TIMESTAMP, updated_on TIMESTAMP, construction_stage INT, construction_stage_updated_at TIMESTAMPTZ);
      CREATE TABLE community_schools (community TEXT, school_name TEXT, school_type TEXT);`);
    const home = { community: 'Cambrian', blockLot: '10-12', legalPlan: '', isOurInventory: true };
    const first = await PropertyService.create({ ...home, address: '46 Cheval Close', listingNotes: 'Pie lot' });
    const second = await PropertyService.create({ ...home, address: '46 Cuddie Drive' });
    assert.equal(first.listingNotes, 'Pie lot');
    await assert.rejects(PropertyService.create({ ...home, address: '46 Cheval Cl' }), /already exists/);
    await assert.rejects(PropertyService.update(second.id, { address: '46 Cheval Close' }), /already exists/);

    const edited = await PropertyService.update(second.id, { occupancy: 'Vacant', interiors: 'Ethereal Zen', possession: 'Immediate', listingNotes: ' Corner lot ' });
    assert.deepEqual([edited.address, edited.occupancy, edited.interiors, edited.possession, edited.listingNotes],
      ['46 Cuddie Drive', 'Vacant', 'Ethereal Zen', 'Immediate', 'Corner lot']);
    // Notes stay unless they are sent, and can be cleared.
    assert.equal((await PropertyService.update(second.id, { beds: 3 })).listingNotes, 'Corner lot');
    assert.equal((await PropertyService.update(second.id, { listingNotes: '' })).listingNotes, null);
    assert.equal((await PropertyService.list()).length, 2);
  } finally {
    mock.restoreAll();
    await db.close();
  }
});

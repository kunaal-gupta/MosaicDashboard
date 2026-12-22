import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { CONSTRUCTION_STAGE_SCHEMA, ADVANCE_CONSTRUCTION_STAGES } from '../services/constructionStageSchema.js';

test('migrates possession and progresses only the current construction stage once per elapsed week', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE properties (property_id UUID PRIMARY KEY, possession TEXT);
      CREATE TABLE transactions (transaction_id UUID PRIMARY KEY, property_id UUID REFERENCES properties,
        updated_on TIMESTAMP DEFAULT now());
      INSERT INTO properties VALUES ('00000000-0000-0000-0000-000000000001', 'Buildbase original');
    `);
    await db.exec(CONSTRUCTION_STAGE_SCHEMA);
    const property = async () => (await db.query<any>('SELECT *, COALESCE(NULLIF(TRIM(possession), \'\'), NULLIF(TRIM(possession_buildbase), \'\')) AS displayed FROM properties')).rows[0];
    const transaction = async (id = 1) => (await db.query<any>(`SELECT * FROM transactions WHERE transaction_id = '00000000-0000-0000-0000-${String(id).padStart(12, '0')}'`)).rows[0];
    assert.equal((await property()).possession, null);
    assert.equal((await property()).displayed, 'Buildbase original');
    assert.equal((await property()).possession_buildbase, 'Buildbase original');
    await db.exec(CONSTRUCTION_STAGE_SCHEMA); // A restart must not migrate overrides again.
    await db.exec(`INSERT INTO transactions(transaction_id, property_id, construction_stage)
      VALUES ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',14)`);
    assert.equal((await property()).possession, 'Under Construction: Stage 14');
    const originalUpdatedOn = (await transaction()).updated_on;
    await db.exec(ADVANCE_CONSTRUCTION_STAGES);
    assert.equal((await transaction()).construction_stage, 14);
    await db.exec(`UPDATE transactions SET construction_stage_updated_at = now() - INTERVAL '8 days'`);
    await db.exec(ADVANCE_CONSTRUCTION_STAGES);
    assert.equal((await transaction()).construction_stage, 15);
    assert.equal((await property()).possession, 'Quick Possession: Stage 15');
    assert.deepEqual((await transaction()).updated_on, originalUpdatedOn);
    const boundary = (await transaction()).construction_stage_updated_at;
    await db.exec(ADVANCE_CONSTRUCTION_STAGES);
    assert.equal((await transaction()).construction_stage, 15);
    assert.deepEqual((await transaction()).construction_stage_updated_at, boundary);
    // Simulate a Buildbase refresh: only its field changes; the new snapshot inherits the clock.
    await db.exec(`UPDATE properties SET possession_buildbase = 'New API value';
      INSERT INTO transactions(transaction_id, property_id, updated_on)
      VALUES ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', now() + INTERVAL '1 second')`);
    assert.equal((await property()).possession, 'Quick Possession: Stage 15');
    assert.equal((await transaction(2)).construction_stage, 15);
    assert.deepEqual((await transaction(2)).construction_stage_updated_at, boundary);
    await db.exec(`UPDATE transactions SET construction_stage_updated_at = now() - INTERVAL '50 days'`);
    await db.exec(ADVANCE_CONSTRUCTION_STAGES);
    assert.equal((await transaction(2)).construction_stage, 20);
    assert.equal((await transaction()).construction_stage, 15); // Historical snapshots do not advance.
    assert.equal((await property()).possession, 'Quick Possession: Stage 20');
    assert.equal((await property()).possession_buildbase, 'New API value');
    await db.exec(ADVANCE_CONSTRUCTION_STAGES);
    assert.equal((await transaction(2)).construction_stage, 20);
    await assert.rejects(db.exec(`UPDATE transactions SET construction_stage = 21`));
    await assert.rejects(db.exec(`UPDATE transactions SET construction_stage = 0`));
    // A manual correction restarts the weekly clock, including stage 1.
    await db.exec(`UPDATE transactions SET construction_stage = 1 WHERE transaction_id = '00000000-0000-0000-0000-000000000002'`);
    assert.equal((await property()).possession, 'Under Construction: Stage 1');
    await db.exec(ADVANCE_CONSTRUCTION_STAGES);
    assert.equal((await transaction(2)).construction_stage, 1);
    await db.exec(`UPDATE transactions SET construction_stage_updated_at = now() - INTERVAL '168 hours' WHERE transaction_id = '00000000-0000-0000-0000-000000000002'`);
    await db.exec(ADVANCE_CONSTRUCTION_STAGES);
    assert.equal((await transaction(2)).construction_stage, 2);
    assert.equal((await property()).possession, 'Under Construction: Stage 2');
    await db.exec(`UPDATE transactions SET construction_stage = NULL WHERE transaction_id = '00000000-0000-0000-0000-000000000002'`);
    assert.equal((await property()).displayed, 'New API value');
    await db.exec(`UPDATE properties SET possession = '  '`);
    assert.equal((await property()).displayed, 'New API value');
    await db.exec(`UPDATE properties SET possession = 'Custom possession'`);
    await db.exec(CONSTRUCTION_STAGE_SCHEMA);
    assert.equal((await property()).displayed, 'Custom possession');
    assert.equal((await property()).possession_buildbase, 'New API value');
  } finally {
    await db.close();
  }
});

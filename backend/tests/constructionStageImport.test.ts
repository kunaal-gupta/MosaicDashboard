import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import { PGlite } from '@electric-sql/pglite';
import { CONSTRUCTION_STAGE_SCHEMA } from '../services/constructionStageSchema.js';
import { applyStageImport, normalizeBlockLot, parseStageLabel, previewStageRows, readStageWorkbook, splitStageDescription, STAGE_IMPORT_PROPERTIES_QUERY, type StageProperty, type StageSourceRow } from '../services/constructionStageImport.js';

const source = (overrides: Partial<StageSourceRow> = {}): StageSourceRow => ({ sheet: 'Price Sheet', rowNumber: 3, project: 'Cambrian Duplexes', description: 'U 10-09, 34 Cheval Close', stageLabel: 'Stage16', ...overrides });
const property = (overrides: Partial<StageProperty> = {}): StageProperty => ({ property_id: 'property1', community: 'Cambrian', block_lot: '10-9', address: '34 CHEVAL CLOSE', transaction_id: 'transaction1', construction_stage: 14, construction_stage_updated_at: '2026-11-01T00:00:00Z', ...overrides });

test('extracts block/lot and address independently and maps confirmed stage labels', () => {
  assert.deepEqual(splitStageDescription('U 10-09, 34 Cheval Close'), { blockLot: '10-09', address: '34 Cheval Close' });
  assert.deepEqual(splitStageDescription('  U  10 – 12, 46 Cheval Close '), { blockLot: '10-12', address: '46 Cheval Close' });
  assert.equal(normalizeBlockLot('10-09'), normalizeBlockLot('10-9'));
  assert.equal(parseStageLabel('Initial'), 1);
  assert.equal(parseStageLabel('Completed'), 20);
  for (const label of ['Stage16', 'Stage 16', '16']) assert.equal(parseStageLabel(label), 16);
  for (const label of ['', 'Stage0', 'Stage21', 'Stage1.5', '16 weeks', '=1+1']) assert.throws(() => parseStageLabel(label));
  assert.throws(() => splitStageDescription('U 10-09'));
});

test('uses Project community mapping and all three identity fields, including Glenridding Ravine', () => {
  const [row] = previewStageRows([source({ project: 'Glenridding   Ravine Townhomes' })], [property({ community: 'Glenridding Ravine' })]);
  assert.equal(row.community, 'Glenridding Ravine');
  assert.equal(row.status, 'Ready');
  assert.equal(row.stage, 16);
  for (const overrides of [{ community: 'Cherot' }, { address: '46 Cheval Close' }, { block_lot: '10-12' }]) {
    assert.equal(previewStageRows([source()], [property(overrides)])[0].status, 'Unmatched');
  }
  assert.equal(previewStageRows([source()], [property({ construction_stage: 16 })])[0].status, 'Unchanged');
  assert.equal(previewStageRows([source()], [property({ transaction_id: null })])[0].status, 'No transaction');
  assert.equal(previewStageRows([source()], [property(), property({ property_id: 'other' })])[0].status, 'Ambiguous');
  assert.ok(previewStageRows([source(), source({ rowNumber: 4 })], [property()]).every(row => row.status === 'Duplicate'));
  assert.equal(previewStageRows([source({ stageLabel: 'Unknown' })], [property()])[0].status, 'Invalid');
});

test('reads stage column by header and ignores completed-unit sheet without evaluating formulas', async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Price Sheet');
  sheet.addRow(['Project', 'Description', 'Model', 'Style', 'Sale Status', 'Current Stage']);
  sheet.addRow(['Glenridding Ravine Townhomes', 'U 10-09, 34 Cheval Close', 'Model', 'Style', 'Available', 'Initial']);
  sheet.addRow(['Cambrian Duplexes', 'U 10-12, 46 Cheval Close', '', '', '', 'Completed']);
  workbook.addWorksheet('Completed Units').addRow(['COMMUNITY', 'LOT', 'ADDRESS', 'PLAN', 'PACKAGE', 'POSSESSION']);
  const data = await readStageWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
  assert.equal(data.rows.length, 2);
  assert.equal(data.rows[0].stageLabel, 'Initial');
  assert.equal(data.rows[1].stageLabel, 'Completed');
  assert.deepEqual(data.ignoredSheets, ['Completed Units']);
  sheet.getCell('F2').value = { formula: '1+1', result: 2 };
  const formulas = await readStageWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
  assert.equal(formulas.rows[0].stageLabel, '2');
  await assert.rejects(readStageWorkbook(Buffer.from('invalid workbook')));
  await assert.rejects(readStageWorkbook(Buffer.from(await new ExcelJS.Workbook().xlsx.writeBuffer())), /No property rows/);
});

test('applies only current matched stages, preserves source possession and rejects stale previews', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE properties (property_id UUID PRIMARY KEY, community TEXT, block_lot TEXT,
      address TEXT, possession TEXT, is_our_inventory BOOLEAN);
      CREATE TABLE transactions (transaction_id UUID PRIMARY KEY, property_id UUID REFERENCES properties,
        list_price NUMERIC, updated_on TIMESTAMP DEFAULT now());
      INSERT INTO properties VALUES ('00000000-0000-0000-0000-000000000001','Cambrian','10-09','34 Cheval Close','Buildbase source',true);`);
    await db.exec(CONSTRUCTION_STAGE_SCHEMA);
    await db.exec(`INSERT INTO transactions (transaction_id,property_id,list_price,construction_stage) VALUES
      ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',500000,14)`);
    const query = (sql: string, params?: any[]) => db.query(sql, params);
    const client = { query };
    const preview = async () => previewStageRows([source()], (await db.query<StageProperty>(STAGE_IMPORT_PROPERTIES_QUERY)).rows);
    const rows = await preview();
    assert.equal(rows[0].status, 'Ready');
    assert.deepEqual(await applyStageImport(client, rows), { updated: 1 });
    const result = (await db.query<any>('SELECT * FROM properties')).rows[0];
    assert.equal(result.possession_buildbase, 'Buildbase source');
    assert.equal(result.possession, 'Quick Possession: Stage 16');
    assert.equal((await db.query<any>('SELECT list_price FROM transactions')).rows[0].list_price, '500000');
    assert.equal((await preview())[0].status, 'Unchanged');
    await assert.rejects(applyStageImport(client, rows), /changed since preview/);
    await assert.rejects(applyStageImport(client, []), /Select/);
    const next = previewStageRows([source({ stageLabel: 'Completed' })], (await db.query<StageProperty>(STAGE_IMPORT_PROPERTIES_QUERY)).rows);
    await db.exec(`UPDATE transactions SET construction_stage = 17`);
    await assert.rejects(applyStageImport(client, next), /changed since preview/);
    assert.equal((await db.query<any>('SELECT construction_stage FROM transactions')).rows[0].construction_stage, 17);
  } finally { await db.close(); }
});

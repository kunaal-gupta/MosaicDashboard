import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import { PGlite } from '@electric-sql/pglite';
import { CONSTRUCTION_STAGE_SCHEMA } from '../services/constructionStageSchema.js';
import { applyStageImport, normalizeBlockLot, parseStageLabel, previewStageRows, previewVarianceSheet, readStageWorkbook, splitStageDescription, STAGE_IMPORT_PROPERTIES_QUERY, type StageProperty, type StageSourceRow } from '../services/constructionStageImport.js';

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
  assert.deepEqual(splitStageDescription('U 10-09'), { blockLot: '10-09', address: '' });
});

test('matches by community and block/lot regardless of address', () => {
  const [row] = previewStageRows([source({ project: 'Glenridding   Ravine Townhomes' })], [property({ community: 'Glenridding Ravine' })]);
  assert.equal(row.community, 'Glenridding Ravine');
  assert.equal(row.status, 'Ready');
  assert.equal(row.stage, 16);
  for (const overrides of [{ community: 'Cherot' }, { block_lot: '10-12' }]) {
    assert.equal(previewStageRows([source()], [property(overrides)])[0].status, 'Unmatched');
  }
  for (const description of ['U 10-09', 'U 10-09, 46 Cheval Close']) {
    assert.equal(previewStageRows([source({ description })], [property()])[0].status, 'Ready');
  }
  assert.equal(previewStageRows([source({ description: 'U 10-09', saleStatus: 'Available', listPrice: '500000' })], [])[0].status, 'Unmatched');
  assert.equal(previewStageRows([source()], [property({ construction_stage: 16 })])[0].status, 'Unchanged');
  assert.equal(previewStageRows([source()], [property({ transaction_id: null })])[0].status, 'No transaction');
  assert.equal(previewStageRows([source()], [property(), property({ property_id: 'other', address: '46 Cheval Close' })])[0].status, 'Ambiguous');
  const duplicateLot = source({ rowNumber: 4, description: 'U 10-09, 46 Cheval Close' });
  assert.ok(previewStageRows([source(), duplicateLot], [property()]).every(row => row.status === 'Duplicate'));
  assert.ok(previewStageRows([source(), duplicateLot], []).every(row => row.status === 'Duplicate'));
  const invalid = previewStageRows([source({ stageLabel: 'Unknown' })], [property()])[0];
  assert.equal(invalid.status, 'Invalid');
  assert.deepEqual(invalid.changes[0], { field: 'Stage', before: 14, after: 'Unknown', changed: true });
});

test('shows only Rohit inventory lots absent from the workbook as unaffected', () => {
  const rohit = { property_builder: 'Rohit Homes', is_our_inventory: true };
  const { unaffectedRows } = previewVarianceSheet([source()], [
    property(rohit),
    property({ ...rohit, property_id: 'unaffected', block_lot: '10-12', address: '46 Cheval Close', list_price: '480000' }),
    property({ ...rohit, property_id: 'external', block_lot: '10-13', is_our_inventory: false }),
    property({ ...rohit, property_id: 'other builder', block_lot: '10-14', property_builder: 'Other' }),
  ]);
  assert.deepEqual(unaffectedRows.map(row => row.propertyId), ['unaffected']);
  assert.equal(unaffectedRows[0].status, 'Not in sheet');
  assert.deepEqual(unaffectedRows[0].changes[2], { field: 'List price', before: 480000, after: 480000, changed: false });
});

test('reads stage column by header and ignores completed-unit sheet without evaluating formulas', async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Price Sheet');
  sheet.addRow(['Project', 'Description', 'Model', 'Style', 'Sales Status', 'Current Stage', 'Notes', 'New List Price', 'List Price']);
  sheet.addRow(['Glenridding Ravine Townhomes', 'U 10-09, 34 Cheval Close', 'Model', 'Style', 'Available', 'Initial', 'Includes appliances', 459900, 449900]);
  sheet.addRow(['Cambrian Duplexes', 'U 10-12, 46 Cheval Close', '', '', '', 'Completed']);
  workbook.addWorksheet('Completed Units').addRow(['COMMUNITY', 'LOT', 'ADDRESS', 'PLAN', 'PACKAGE', 'POSSESSION']);
  const data = await readStageWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
  assert.equal(data.rows.length, 2);
  assert.equal(data.rows[0].stageLabel, 'Initial');
  assert.equal(data.rows[1].stageLabel, 'Completed');
  assert.equal(data.rows[0].saleStatus, 'Available');
  assert.equal(data.rows[0].listPrice, '449900');
  assert.equal(data.rows[0].newListPrice, '459900');
  assert.equal(data.rows[0].notes, 'Includes appliances');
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
    await db.exec(`CREATE TABLE properties (property_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), community TEXT, block_lot TEXT,
      address TEXT, possession TEXT, is_our_inventory BOOLEAN, legal_plan TEXT DEFAULT '',
      listing_notes TEXT, model TEXT, interiors TEXT, property_builder TEXT);
      CREATE TABLE transactions (transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), property_id UUID REFERENCES properties,
        list_price NUMERIC, updated_on TIMESTAMP DEFAULT now(), status TEXT NOT NULL DEFAULT 'Active',
        dom INTEGER, mls_number TEXT, mls_source TEXT, sold_price NUMERIC, sold_date TIMESTAMP);
      CREATE TABLE variance_sheet_import_log (file_name TEXT, actor_id TEXT, added INTEGER, updated INTEGER, details JSONB);
      INSERT INTO properties (property_id, community, block_lot, address, possession, is_our_inventory) VALUES ('00000000-0000-0000-0000-000000000001','Cambrian','10-09','34 Cheval Close','Buildbase source',true);`);
    await db.exec(CONSTRUCTION_STAGE_SCHEMA);
    await db.exec(`INSERT INTO transactions (transaction_id,property_id,list_price,construction_stage) VALUES
      ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',500000,14)`);
    const query = (sql: string, params?: any[]) => db.query(sql, params);
    const client = { query };
    const preview = async () => previewStageRows([source()], (await db.query<StageProperty>(STAGE_IMPORT_PROPERTIES_QUERY)).rows);
    const rows = await preview();
    assert.equal(rows[0].status, 'Ready');
    assert.deepEqual(await applyStageImport(client, rows), { updated: 1, added: 0 });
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

    const current = () => db.query<StageProperty>(STAGE_IMPORT_PROPERTIES_QUERY).then(result => result.rows);
    const submitted = source({ stageLabel: '17', saleStatus: 'Conditional', listPrice: '510000',
      newListPrice: '$520,000', notes: 'Includes appliances' });
    const newSource = source({ rowNumber: 4, description: 'U 10-12, 46 Cheval Close', saleStatus: 'Available',
      listPrice: '484900', notes: 'Pie lot' });
    const skipped = source({ rowNumber: 5, description: 'U 10-13, 50 Cheval Close', saleStatus: 'Available',
      listPrice: '494900' });
    const [update, add, skip] = previewStageRows([submitted, newSource, skipped], await current());
    assert.deepEqual([update.status, add.status, skip.status], ['Ready', 'New property', 'New property']);
    assert.deepEqual(update.changes.map(({ changed }) => changed), [false, true, true, true]);
    const oldVersion = (await current())[0].construction_stage_updated_at;
    assert.deepEqual(await applyStageImport(client, [update, add], { fileName: 'SV.xlsx', actorId: 'admin' }), { updated: 1, added: 1 });
    const saved = (await current()).find(row => row.address === '34 Cheval Close')!;
    assert.equal(saved.sale_status, 'Pending');
    assert.equal(saved.listing_notes, 'Includes appliances');
    assert.deepEqual(saved.construction_stage_updated_at, oldVersion);
    const history = await db.query<{ list_price: string }>('SELECT list_price FROM transactions WHERE property_id = $1 ORDER BY updated_on', [saved.property_id]);
    assert.deepEqual(history.rows.map(row => row.list_price), ['500000', '520000']);
    const added = (await current()).find(row => row.address === '46 Cheval Close')!;
    assert.equal(added.sale_status, 'Active');
    assert.equal(added.listing_notes, 'Pie lot');
    assert.ok(!(await current()).some(row => row.address === '50 Cheval Close'));
    const log = (await db.query<{ details: Array<{ action: string }> }>('SELECT details FROM variance_sheet_import_log')).rows[0];
    assert.deepEqual(log.details.map(row => row.action), ['Updated', 'Added']);
    assert.equal(previewStageRows([submitted], await current())[0].status, 'Unchanged');
    await assert.rejects(applyStageImport(client, [add]), /changed since preview/);

    const blank = previewStageRows([source({ stageLabel: '', notes: '' })], await current())[0];
    assert.equal(blank.status, 'Unchanged');
    assert.equal(blank.changes.find(row => row.field === 'Notes')?.after, 'Includes appliances');
  } finally { await db.close(); }
});

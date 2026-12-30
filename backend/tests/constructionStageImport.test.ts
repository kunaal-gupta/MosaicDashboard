import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import { PGlite } from '@electric-sql/pglite';
import { CONSTRUCTION_STAGE_SCHEMA } from '../services/constructionStageSchema.js';
import { PROPERTY_IDENTITY_SCHEMA } from '../services/homeAddress.js';
import { applyStageImport, normalizeBlockLot, parseStageLabel, previewStageRows, previewVarianceSheet, readStageWorkbook, splitStageDescription, validateStageInput, STAGE_IMPORT_PROPERTIES_QUERY, type StageProperty, type StageSourceRow } from '../services/constructionStageImport.js';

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

test('matches by community, block/lot and address', () => {
  const [row] = previewStageRows([source({ project: 'Glenridding   Ravine Townhomes' })], [property({ community: 'Glenridding Ravine' })]);
  assert.equal(row.community, 'Glenridding Ravine');
  assert.equal(row.status, 'Ready');
  assert.equal(row.stage, 16);
  for (const overrides of [{ community: 'Cherot' }, { block_lot: '10-12' }]) {
    assert.equal(previewStageRows([source()], [property(overrides)])[0].status, 'Unmatched');
  }
  for (const description of ['U 10-09', 'U 10-09, TBD', 'U 10-09, 34 Cheval Cl NW']) {
    assert.equal(previewStageRows([source({ description })], [property()])[0].status, 'Ready');
  }
  assert.equal(previewStageRows([source({ description: 'U 10-09, 46 Cheval Close' })], [property()])[0].propertyId, null);
  assert.equal(previewStageRows([source({ description: 'U 06-67, #3, 16231 19 Avenue SW' })],
    [property({ block_lot: '6-67', address: 'Unit 3 16231 19 Ave' })])[0].status, 'Ready');
  assert.equal(previewStageRows([source({ description: 'U 10-09', saleStatus: 'Available', listPrice: '500000' })], [])[0].status, 'Unmatched');
  assert.equal(previewStageRows([source()], [property({ construction_stage: 16 })])[0].status, 'Unchanged');
  assert.equal(previewStageRows([source()], [property({ transaction_id: null })])[0].status, 'No transaction');
  assert.equal(previewStageRows([source()], [property(), property({ property_id: 'other' })])[0].status, 'Ambiguous');
  const duplicateLot = source({ rowNumber: 4, stageLabel: 'Stage 3' });
  const choices = previewStageRows([source(), duplicateLot], []);
  assert.ok(choices[0].choice && choices.every(row => row.choice === choices[0].choice));
  const neighbours = previewStageRows([source(), source({ rowNumber: 4, description: 'U 10-09, 46 Cheval Close' })], []);
  assert.ok(neighbours.every(row => row.choice === null));
  const invalid = previewStageRows([source({ stageLabel: 'Unknown' })], [property()])[0];
  assert.equal(invalid.status, 'Invalid');
  assert.deepEqual(invalid.changes[0], { field: 'Stage', before: 14, after: 'Unknown', changed: true });
});

const rohit = { property_builder: 'Rohit Homes', is_our_inventory: true, sale_status: 'Active' };

test('marks only on-market Rohit lots absent from the workbook as sold', () => {
  const { soldRows, unaffectedRows } = previewVarianceSheet([source()], [
    property(rohit),
    property({ ...rohit, property_id: 'active', block_lot: '10-12', address: '46 Cheval Close', list_price: '480000' }),
    property({ ...rohit, property_id: 'pending', block_lot: '10-15', address: '58 Cheval Close', sale_status: 'Pending' }),
    property({ ...rohit, property_id: 'imported', block_lot: '10-16', address: '60 Cheval Close', property_builder: null, mls_source: 'Variance Sheet' }),
    property({ ...rohit, property_id: 'sold', block_lot: '10-17', sale_status: 'Sold' }),
    property({ ...rohit, property_id: 'unlisted', block_lot: '10-18', transaction_id: null, sale_status: null }),
    property({ ...rohit, property_id: 'external', block_lot: '10-13', is_our_inventory: false }),
    property({ ...rohit, property_id: 'other builder', block_lot: '10-14', property_builder: 'Other' }),
    property({ ...rohit, property_id: 'no builder', block_lot: '10-19', property_builder: null }),
  ]);
  assert.deepEqual(soldRows.map(row => row.propertyId), ['active', 'pending', 'imported']);
  assert.ok(soldRows.every(row => row.caution === null));
  assert.deepEqual(soldRows[0].changes[1], { field: 'Status', before: 'Active', after: 'Sold', changed: true });
  assert.deepEqual(soldRows[0].changes[2], { field: 'List price', before: 480000, after: 480000, changed: false });
  assert.deepEqual(unaffectedRows.map(row => row.propertyId), ['sold', 'unlisted']);
});

test('cautions when an absent lot may still be in the workbook', () => {
  const absent = property({ ...rohit, property_id: 'absent', block_lot: '10-12', address: '46 Cheval Close' });
  const elsewhere = source({ description: 'U 11-12, 46 CHEVAL CLOSE', saleStatus: 'Available', listPrice: '500000' });
  const renamed = previewVarianceSheet([elsewhere], [absent]);
  assert.match(renamed.soldRows[0].caution!, /has this address as/);
  assert.match(renamed.rows[0].caution!, /duplicate/);
  assert.match(previewVarianceSheet([source({ description: 'Lot unknown' })], [absent]).soldRows[0].caution!, /no readable block\/lot/);
  assert.equal(previewVarianceSheet([source({ project: 'Cherot', description: 'Total' })], [absent]).soldRows[0].caution, null);
});

test('uses one of several identical rows and offers a choice between different ones', async () => {
  const listed = source({ saleStatus: 'Available', listPrice: '500000' });
  // Formatting differences and an unused list price are not different data.
  const same = source({ rowNumber: 9, description: 'U 10-9, 34 CHEVAL CLOSE', stageLabel: '16', saleStatus: 'Active', listPrice: '1', newListPrice: '$500,000' });
  const identical = previewStageRows([listed, same], [property(rohit)]);
  assert.deepEqual(identical.map(row => [row.status, row.choice]), [['Ready', null], ['Repeated', null]]);
  assert.match(identical[1].message, /Same data as another row/);

  const cheaper = source({ ...same, newListPrice: '490000' });
  const different = previewStageRows([listed, same, cheaper], [property(rohit)]);
  assert.ok(different.every(row => row.status === 'Ready' && row.choice));
  const client = { query: async () => ({ rows: [property(rohit)] }) };
  await assert.rejects(applyStageImport(client, [different[0], different[2]]), /only one workbook row/);
  assert.equal(previewStageRows([different[2]], [property(rohit)])[0].expectedVersion, different[2].expectedVersion);

  const models = [source({ ...listed, model: 'Ethan' }), source({ ...listed, rowNumber: 4, model: 'Ava' })];
  assert.ok(previewStageRows(models, []).every(row => row.choice));
  // The model is saved only where Radar has none.
  assert.ok(previewStageRows(models, [property(rohit)]).every(row => row.choice));
  assert.deepEqual(previewStageRows(models, [property({ ...rohit, model: 'Ethan' })]).map(row => row.status), ['Ready', 'Repeated']);

  const absent = property({ ...rohit, property_id: 'absent', block_lot: '10-12', address: '46 Cheval Close' });
  const wrongLot = source({ rowNumber: 4, description: 'U 10-09, 46 Cheval Close' });
  assert.match(previewVarianceSheet([listed, wrongLot], [property(rohit), absent]).soldRows[0].caution!, /has this address as/);
});

test('matches the right Radar record when several share a lot', () => {
  const listed = source({ saleStatus: 'Available', listPrice: '500000' });
  const neighbour = source({ ...listed, rowNumber: 4, description: 'U 10-09, 46 Cuddie Drive' });
  const cuddie = property({ ...rohit, property_id: 'cuddie', address: '46 Cuddie Drive' });
  const mls = property({ ...rohit, property_id: 'mls', is_our_inventory: false });
  const sold = property({ ...rohit, property_id: 'sold', sale_status: 'Sold' });
  const matched = previewStageRows([listed, neighbour], [mls, sold, property(rohit), cuddie]);
  assert.deepEqual(matched.map(row => [row.propertyId, row.status, row.choice]), [['property1', 'Ready', null], ['cuddie', 'Ready', null]]);
  assert.deepEqual(previewVarianceSheet([listed], [property(rohit), cuddie]).soldRows.map(row => row.propertyId), ['cuddie']);
  // A second record for the same home is a Radar duplicate, not a sale.
  const twice = previewVarianceSheet([listed], [property(rohit), property({ ...rohit, property_id: 'copy' })]);
  assert.equal(twice.soldRows.length, 0);
  assert.match(twice.rows[0].message, /2 records for this lot.*Data Manager/);
});

test('treats another address on the same lot as a separate home', async () => {
  const listed = source({ saleStatus: 'Available', listPrice: '500000' });
  const other = source({ ...listed, rowNumber: 4, description: 'U 10-09, 46 Cuddie Drive' });
  const { rows, soldRows } = previewVarianceSheet([listed, other], [property(rohit)]);
  assert.deepEqual(rows.map(row => [row.status, row.choice, row.caution]), [['Ready', null, null], ['New property', null, null]]);
  assert.equal(soldRows.length, 0);
  const [alone] = previewStageRows(validateStageInput([rows[1]]), [property(rohit)]);
  assert.deepEqual([alone.status, alone.expectedVersion], [rows[1].status, rows[1].expectedVersion]);
  // This holds even when Radar's home on the lot is missing from the workbook.
  const renamed = previewVarianceSheet([other], [property(rohit)]);
  assert.deepEqual([renamed.rows[0].status, renamed.rows[0].caution], ['New property', null]);
  assert.deepEqual(renamed.soldRows.map(row => [row.propertyId, row.caution]), [['property1', null]]);
});

test('keeps other builders out and accepts Sold from the workbook', () => {
  const [other] = previewStageRows([source()], [property({ ...rohit, property_builder: 'Other' })]);
  assert.equal(other.status, 'Ambiguous');
  const [sold] = previewStageRows([source({ saleStatus: 'Sold' })], [property(rohit)]);
  assert.deepEqual([sold.status, sold.importStatus], ['Ready', 'Sold']);
  for (const saleStatus of ['Available - Internal Only', 'available – internal only', 'Available-Internal Only']) {
    assert.equal(previewStageRows([source({ saleStatus })], [property(rohit)])[0].importStatus, 'Active');
  }
  assert.equal(previewStageRows([source({ saleStatus: 'On hold' })], [property(rohit)])[0].status, 'Invalid');
});

test('reads stage column by header and lists completed units separately without evaluating formulas', async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Price Sheet');
  sheet.addRow(['Project', 'Description', 'Model', 'Style', 'Sales Status', 'Current Stage', 'Notes', 'New List Price', 'List Price']);
  sheet.addRow(['Glenridding Ravine Townhomes', 'U 10-09, 34 Cheval Close', 'Model', 'Style', 'Available', 'Initial', 'Includes appliances', 459900, 449900]);
  sheet.addRow(['Cambrian Duplexes', 'U 10-12, 46 Cheval Close', '', '', '', 'Completed']);
  sheet.addRow(['Description', 'Project', 'Current Stage']);
  sheet.addRow(['U 10-13, 50 Cheval Close', 'Cambrian Duplexes', 'Stage 4']);
  workbook.addWorksheet('Completed Units').addRows([
    ['COMMUNITY', 'LOT', 'ADDRESS', 'PLAN', 'PACKAGE', 'POSSESSION'], ['Cambrian', '10-20', '70 Cheval Close', 'Landon', 'Ethereal Zen', 46096],
    ['Cambrian', '10-12', '46 Cheval Cl', 'Ethan', '', 'Immediate'], ['Cambrian', '10-12', '46 Cuddie Drive', 'Fen']]);
  const data = await readStageWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
  assert.equal(data.rows.length, 5);
  assert.deepEqual([data.rows[2].project, data.rows[2].stageLabel], ['Cambrian Duplexes', 'Stage 4']);
  assert.equal(data.rows[0].stageLabel, 'Initial');
  assert.equal(data.rows[1].stageLabel, 'Completed');
  assert.equal(data.rows[0].saleStatus, 'Available');
  assert.equal(data.rows[0].listPrice, '449900');
  assert.equal(data.rows[0].newListPrice, '459900');
  assert.equal(data.rows[0].notes, 'Includes appliances');
  assert.deepEqual(data.ignoredSheets, []);
  // A home on both sheets is one row; the others stand alone.
  assert.deepEqual([data.rows[1].model, data.rows[1].possession], ['Ethan', 'Immediate']);
  assert.deepEqual(data.rows.slice(3).map(row => [row.sheet, row.description, row.model, row.style, row.possession]), [
    ['Completed Units', '10-20, 70 Cheval Close', 'Landon', 'Ethereal Zen', '2026-03-15'], ['Completed Units', '10-12, 46 Cuddie Drive', 'Fen', '', '']]);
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
      address TEXT, possession TEXT, size NUMERIC, is_our_inventory BOOLEAN, legal_plan TEXT DEFAULT '',
      listing_notes TEXT, model TEXT, interiors TEXT, property_builder TEXT);
      CREATE TABLE transactions (transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), property_id UUID REFERENCES properties,
        list_price NUMERIC, updated_on TIMESTAMP DEFAULT now(), status TEXT NOT NULL DEFAULT 'Active',
        dom INTEGER, mls_number TEXT, mls_source TEXT, sold_price NUMERIC, sold_date TIMESTAMP);
      CREATE TABLE variance_sheet_import_log (file_name TEXT, actor_id TEXT, added INTEGER, updated INTEGER, sold INTEGER, details JSONB);
      INSERT INTO properties (property_id, community, block_lot, address, possession, is_our_inventory) VALUES ('00000000-0000-0000-0000-000000000001','Cambrian','10-09','34 Cheval Close','Buildbase source',true);`);
    await db.exec(CONSTRUCTION_STAGE_SCHEMA);
    await db.exec(`INSERT INTO transactions (transaction_id,property_id,list_price,construction_stage) VALUES
      ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',500000,14)`);
    const query = (sql: string, params?: any[]) => db.query(sql, params);
    const client = { query };
    const preview = async () => previewStageRows([source()], (await db.query<StageProperty>(STAGE_IMPORT_PROPERTIES_QUERY)).rows);
    const rows = await preview();
    assert.equal(rows[0].status, 'Ready');
    assert.deepEqual(await applyStageImport(client, rows), { updated: 1, added: 0, sold: 0 });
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
    assert.deepEqual(await applyStageImport(client, [update, add], { fileName: 'SV.xlsx', actorId: 'admin' }), { updated: 1, added: 1, sold: 0 });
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

    // The added home has a builder now, so leaving it out of a later workbook marks it sold.
    const { soldRows } = previewVarianceSheet([submitted], await current());
    assert.deepEqual(soldRows.map(row => row.address), ['46 Cheval Close']);
    const selection = soldRows.map(row => ({ propertyId: row.propertyId, expectedVersion: row.expectedVersion }));
    await assert.rejects(applyStageImport(client, [], undefined, [{ ...selection[0], expectedVersion: 'stale' }]), /changed since preview/);
    await assert.rejects(applyStageImport(client, [], undefined, [{ propertyId: saved.property_id, expectedVersion: '' }]), /changed since preview/);
    assert.deepEqual(await applyStageImport(client, [], { fileName: 'SV.xlsx', actorId: 'admin' }, selection), { updated: 0, added: 0, sold: 1 });
    const { rows: sales } = await db.query<any>('SELECT * FROM transactions WHERE property_id = $1 ORDER BY updated_on', [added.property_id]);
    assert.deepEqual(sales.map(row => row.status), ['Active', 'Sold']);
    assert.equal(sales[1].list_price, '484900');
    assert.equal(sales[1].construction_stage, sales[0].construction_stage);
    assert.ok(sales[1].sold_date);
    assert.equal(sales[1].sold_price, null);
    const soldLog = (await db.query<any>('SELECT sold, details FROM variance_sheet_import_log WHERE sold > 0')).rows;
    assert.deepEqual(soldLog.map(row => [row.sold, row.details[0].action]), [[1, 'Sold']]);
    await assert.rejects(applyStageImport(client, [], undefined, selection), /changed since preview/);
    assert.equal(previewVarianceSheet([submitted], await current()).soldRows.length, 0);
  } finally { await db.close(); }
});

test('counts homes on sheets without prices as listed and saves details Radar is missing', async () => {
  const completed: StageSourceRow = { sheet: 'Completed Units', rowNumber: 2, project: 'Cambrian', description: '10-12, 46 Cheval Close',
    stageLabel: '', model: 'Landon', style: 'Ethereal Zen', possession: '2026-03-15' };
  const listed = property({ ...rohit, block_lot: '10-12', address: '46 Cheval Close', construction_stage: null, model: 'Ethan', interiors: ' ' });
  const { rows, soldRows } = previewVarianceSheet(validateStageInput([completed]), [listed]);
  assert.equal(soldRows.length, 0);
  assert.equal(rows[0].status, 'Ready');
  assert.ok(rows[0].changes.every(change => !change.changed));
  // Radar's own model stays.
  assert.deepEqual(rows[0].details.map(({ field, after }) => [field, after]), [['Interiors', 'Ethereal Zen'], ['Possession', '2026-03-15']]);
  // A construction stage writes possession itself.
  assert.deepEqual(previewStageRows([completed], [{ ...listed, construction_stage: 12 }])[0].details.map(({ field }) => field), ['Interiors']);
  assert.equal(previewStageRows([completed], [{ ...listed, interiors: 'X', possession: 'Y' }])[0].status, 'Unchanged');
  assert.deepEqual([previewStageRows([completed], [])[0].status, previewStageRows([{ ...completed, saleStatus: 'Available', newListPrice: '500000' }], [])[0].status],
    ['Unchanged', 'New property']);

  const db = new PGlite();
  try {
    // The rule older databases start with.
    await db.exec(`CREATE TABLE properties (property_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), community TEXT, block_lot TEXT,
      address TEXT, possession TEXT, possession_buildbase TEXT, size NUMERIC, is_our_inventory BOOLEAN, legal_plan TEXT DEFAULT '', listing_notes TEXT, model TEXT, interiors TEXT,
      property_builder TEXT, UNIQUE (community, block_lot, legal_plan));
      CREATE TABLE transactions (transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), property_id UUID REFERENCES properties,
        list_price NUMERIC, updated_on TIMESTAMP DEFAULT now(), status TEXT, dom INTEGER, mls_number TEXT, mls_source TEXT, sold_price NUMERIC, sold_date TIMESTAMP);
      INSERT INTO properties (community, block_lot, address, is_our_inventory, property_builder, listing_notes)
        VALUES ('Cambrian','10-12','46 Cheval Close',true,'Rohit Homes','Keep me');
      INSERT INTO transactions (property_id, status, list_price) SELECT property_id, 'Pending', 499900 FROM properties;`);
    await db.exec(CONSTRUCTION_STAGE_SCHEMA);
    await db.exec(PROPERTY_IDENTITY_SCHEMA);
    await db.exec(PROPERTY_IDENTITY_SCHEMA);
    const neighbour = source({ description: 'U 10-12, 46 Cuddie Drive', saleStatus: 'Available', listPrice: '484900', model: 'Fen' });
    const submitted = previewStageRows([completed, neighbour], (await db.query<StageProperty>(STAGE_IMPORT_PROPERTIES_QUERY)).rows);
    assert.deepEqual(await applyStageImport({ query: (sql, params) => db.query(sql, params) }, submitted), { updated: 1, added: 1, sold: 0 });
    const saved = (await db.query<any>('SELECT address, model, interiors, possession, listing_notes FROM properties ORDER BY address')).rows;
    assert.deepEqual(saved[0], { address: '46 Cheval Close', model: 'Landon', interiors: 'Ethereal Zen', possession: '2026-03-15', listing_notes: 'Keep me' });
    assert.deepEqual([saved[1].address, saved[1].model], ['46 Cuddie Drive', 'Fen']);
    // Filling in details leaves the listing itself alone.
    assert.deepEqual((await db.query<any>(`SELECT status FROM transactions JOIN properties USING (property_id) WHERE address = '46 Cheval Close'`)).rows, [{ status: 'Pending' }]);
    await assert.rejects(db.query(`INSERT INTO properties (community, block_lot, address) VALUES ('Cambrian','10-12','46 Cuddie Drive')`), /properties_home_identity_key/);
  } finally { await db.close(); }
});

test('imports the Happy Planet Homes workbook without touching Rohit homes', async () => {
  const workbook = new ExcelJS.Workbook();
  // Block and Lot trade places between HPH files.
  workbook.addWorksheet('inventory list').addRows([
    ['Inventory List'],
    ['Edgemont 4A'],
    ['Name', 'Block', 'Lot', 'Possession', 'Status', 'Layout', 'Pocket Size', 'House size sq ft.', 'List Price', 'Construction status'],
    ['211 Sample  Green NW', 36, 2, 'Immediate', 'Pending', 'Augusta- Elevation 2', 28, 2318, '$ 749,800.00', 'Finishings'],
    ['710 SAMPLE CLOSE NW', 36, 11, 'Janurary 2027', 'Active', 'The Ivy II', 28, 2400, '$769,800.00', 'Finishings'],
    [],
    ['Starling south Stage 2'],
    ['Name', 'Lot', 'Block', 'Possession', 'Status', 'Layout', 'Pocket Size', 'House size sq ft.', 'List Price', 'Construction status'],
    ['1135 Sample Drive NW', 7, 8, '', 'Active', 'Monoco', 26, '', 'TBD', 'Internal Review'],
  ]);
  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  const { rows } = await readStageWorkbook(buffer, 'hph');
  assert.deepEqual(rows.map(row => [row.project, row.description, row.possession, row.listPrice]), [
    ['Edgemont', '36-2, 211 Sample Green NW', 'Immediate', '$ 749,800.00'],
    ['Edgemont', '36-11, 710 Sample Close NW', 'January 2027', '$769,800.00'],
    ['Starling South', '8-7, 1135 Sample Drive NW', '', ''],
  ]);
  await assert.rejects(readStageWorkbook(buffer), /right builder/);

  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE properties (property_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), community TEXT, block_lot TEXT, address TEXT,
      possession TEXT, possession_buildbase TEXT, size NUMERIC, is_our_inventory BOOLEAN, listing_notes TEXT, model TEXT, interiors TEXT, property_builder TEXT);
      CREATE TABLE floor_plans (model_type TEXT);
      CREATE TABLE transactions (transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(), property_id UUID REFERENCES properties,
        list_price NUMERIC, updated_on TIMESTAMP DEFAULT now(), status TEXT, dom INTEGER, mls_number TEXT, mls_source TEXT, sold_price NUMERIC, sold_date TIMESTAMP);
      INSERT INTO floor_plans VALUES ('Augusta'), ('Ivy II'), ('Monaco');
      INSERT INTO properties (community, block_lot, address, is_our_inventory, property_builder, model, size, possession) VALUES
        ('Edgemont','36-02','211 Sample Green',true,'Happy Planet Homes','Ohio',2000,'Fall 2026'),
        ('Starling','8-7','1135 Sample Dr',true,'Happy Planet Homes','Monaco',2100,'Spring 2027'),
        ('Edgemont','36-3','213 Sample Green',true,'Happy Planet Homes','Ohio',1400,NULL),
        ('Edgemont','1-1','1 Rohit Way',true,'Rohit Homes','Ethan',1500,NULL);
      INSERT INTO transactions (property_id, status, list_price) SELECT property_id, 'Active', 600000 FROM properties;`);
    await db.exec(CONSTRUCTION_STAGE_SCHEMA);
    const homes = async () => (await db.query<StageProperty>(STAGE_IMPORT_PROPERTIES_QUERY)).rows;
    const preview = previewVarianceSheet(rows, await homes(), 'hph', ['Augusta', 'Ivy II', 'Monaco']);
    // Same block/lot and address under another community is the same home, and a linked model survives an unknown layout.
    assert.deepEqual(preview.rows.map(row => row.status), ['Ready', 'New property', 'Unchanged']);
    assert.deepEqual(preview.soldRows.map(row => row.address), ['213 Sample Green']);
    // The Rohit import never offers these homes as sold.
    assert.deepEqual(previewVarianceSheet([], await homes()).soldRows.map(row => row.address), ['1 Rohit Way']);
    const result = await applyStageImport({ query: (sql, params) => db.query(sql, params) }, preview.rows.slice(0, 2), undefined,
      preview.soldRows.map(row => ({ propertyId: row.propertyId!, expectedVersion: row.expectedVersion! })), 'hph');
    assert.deepEqual(result, { updated: 1, added: 1, sold: 1 });
    const saved = (await db.query<any>(`SELECT DISTINCT ON (address) address, model, size::float, possession, property_builder, status, list_price::float
      FROM properties JOIN transactions USING (property_id) ORDER BY address, updated_on DESC`)).rows.map(row => Object.values(row));
    assert.deepEqual(saved, [
      ['1 Rohit Way', 'Ethan', 1500, null, 'Rohit Homes', 'Active', 600000],
      ['1135 Sample Dr', 'Monaco', 2100, 'Spring 2027', 'Happy Planet Homes', 'Active', 600000],
      ['211 Sample Green', 'Augusta', 2318, 'Immediate', 'Happy Planet Homes', 'Pending', 749800],
      ['213 Sample Green', 'Ohio', 1400, null, 'Happy Planet Homes', 'Sold', 600000],
      ['710 Sample Close NW', 'Ivy II', 2400, 'January 2027', 'Happy Planet Homes', 'Active', 769800],
    ]);
    assert.ok(previewVarianceSheet(rows, await homes(), 'hph', ['Augusta', 'Ivy II', 'Monaco']).rows.every(row => row.status === 'Unchanged'));
  } finally { await db.close(); }
});

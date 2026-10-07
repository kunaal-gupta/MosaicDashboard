import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import vm from 'node:vm';

// Exercise the actual source without importing database connections or requiring
// installed app dependencies. Requires Node 22.18+ (or Node 24).
function loadSource(file, bindings, exports = []) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8')
    .replace(/^import\s[\s\S]*?;\n/gm, '')
    .replace(/^export default .*;$/gm, '')
    .replace(/^export /gm, '');
  const context = vm.createContext({ ...bindings, console, process, URL });
  vm.runInContext(stripTypeScriptTypes(source) +
    `\nthis.exposed = { ${exports.join(', ')} };`, context);
  return context.exposed;
}

const previousTransaction = {
  transaction_id: 't1', status: 'Active', dom: 5,
  list_price: '500000', sold_price: null, sold_date: null
};

async function syncFixture(status = 'Available', dom = 6, price = 500000) {
  const calls = [];
  const existing = {
    property_id: 'p1', community: 'Woodhaven', block_lot: '1-2',
    transaction_id: 't1', last_status: 'Active', last_dom: 5,
    last_list_price: '500000', latest_transaction: previousTransaction
  };
  const client = { query: async (sql, values) => {
    calls.push({ sql, values });
    return { rows: sql.includes('SELECT p.*') ? [existing] : [{ property_id: 'p1' }] };
  } };
  const service = loadSource('../services/buildbaseSyncService.ts', {
    pool: { query: async () => ({ rows: [existing] }) },
    resolveCommunityName: value => value
  }, ['normalizeBuildbaseRows', 'upsertFromPreviewRow']);
  const rows = await service.normalizeBuildbaseRows({ communityListings: [{
    communityName: 'Woodhaven', quickPossessionLists: [{ listings: [{
      block: '1', lot: '2', address: '123 Test Street', saleStatus: status,
      listPrice: price, dom
    }] }]
  }] });
  if (rows[0]) await service.upsertFromPreviewRow(client, rows[0]);
  return { rows, calls };
}

test('sold rows reach preview and insert a Sold status transition', async () => {
  const { rows, calls } = await syncFixture('Sold');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].transaction.status, 'Sold');
  assert.equal(calls.find(c => c.sql.includes('INSERT INTO transactions')).values[1], 'Sold');
});

test('unknown BuildBase statuses remain excluded', async () => {
  assert.equal((await syncFixture('Unknown')).rows.length, 0);
});

test('DOM-only changes update the latest transaction in place', async () => {
  const { rows, calls } = await syncFixture();
  assert.ok(rows[0].differences.some(d => d.field === 'dom'));
  assert.equal(calls.filter(c => c.sql.includes('INSERT INTO transactions')).length, 0);
  const update = calls.find(c => c.sql.includes('UPDATE transactions'));
  assert.match(update.sql, /SET dom = \$2/);
  assert.deepEqual(Array.from(update.values), ['t1', 6]);
});

test('price changes still create history and missing DOM preserves existing DOM', async () => {
  const changed = await syncFixture('Available', 6, 510000);
  assert.equal(changed.calls.find(c => c.sql.includes('INSERT INTO transactions')).values[3], 510000);
  const missing = await syncFixture('Available', null);
  assert.equal(missing.calls.find(c => c.sql.includes('UPDATE transactions')).values[1], 5);
});

async function uploadFixture(legalPlan, matches) {
  const calls = [];
  const client = { release() {}, query: async (sql, values) => {
    calls.push({ sql, values });
    if (sql.includes('SELECT property_id')) return { rows: matches };
    if (sql.includes('SELECT transaction_id')) return { rows: [{ transaction_id: 't1' }] };
    if (sql.includes('INSERT INTO properties')) return { rows: [{ property_id: 'new' }] };
    return { rows: [] };
  } };
  let handler;
  const router = { get() {}, put() {}, delete() {}, post(route, ...handlers) {
    if (route === '/property-transactions/bulk') handler = handlers.at(-1);
  } };
  loadSource('../routes/adminDataRoutes.ts', {
    express: { Router: () => router }, pool: { connect: async () => client },
    requireAuth() {}, requireSuperAdmin() {}
  });
  const response = { statusCode: 200, status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; } };
  await handler({ body: { rows: [{ community: 'Woodhaven', block_lot: '1-2', legal_plan: legalPlan }] } }, response);
  return { calls, response };
}

test('omitted or blank legal plan reuses a unique analytics match', async () => {
  for (const plan of [undefined, '   ']) {
    const { calls, response } = await uploadFixture(plan, [{ property_id: 'p1' }]);
    const lookup = calls.find(c => c.sql.includes('SELECT property_id'));
    assert.match(lookup.sql, /\$3 = '' OR/);
    assert.match(lookup.sql, /is_our_inventory IS NOT TRUE/);
    assert.equal(lookup.values[2], '');
    assert.equal(response.body.insertedProperties, 0);
    assert.equal(response.body.updatedProperties, 1);
    assert.match(calls.find(c => c.sql.includes('UPDATE properties')).sql,
      /legal_plan = COALESCE\(NULLIF\(\$9, ''\), legal_plan\)/);
  }
});

test('ambiguous omitted-plan upload rolls back before modifying properties', async () => {
  const { calls, response } = await uploadFixture(undefined, [{ property_id: 'p1' }, { property_id: 'p2' }]);
  assert.equal(response.statusCode, 400);
  assert.match(response.body.error, /Include Legal Plan/);
  assert.ok(calls.some(c => c.sql === 'ROLLBACK'));
  assert.equal(calls.filter(c => /(?:UPDATE|INSERT INTO) properties/.test(c.sql)).length, 0);
});

test('provided legal plan is normalized and retains exact matching', async () => {
  const { calls, response } = await uploadFixture(' Plan-A ', [{ property_id: 'p1' }]);
  const lookup = calls.find(c => c.sql.includes('SELECT property_id'));
  assert.equal(lookup.values[2], 'Plan-A');
  assert.match(lookup.sql, /LOWER\(TRIM\(COALESCE\(legal_plan, ''\)\)\) = LOWER\(TRIM\(\$3\)\)/);
  assert.equal(response.statusCode, 200);
});

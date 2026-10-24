import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createBase44PreviewHandler } from '../services/base44Preview.js';

async function request(load: (token: string) => Promise<unknown>, token: string | undefined = 'test-credential', timeout = 1000) {
  const app = express();
  app.get('/preview', createBase44PreviewHandler(load, () => token, timeout));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  try {
    const port = (server.address() as { port: number }).port;
    const response = await fetch(`http://127.0.0.1:${port}/preview`);
    return { status: response.status, body: await response.json(), cache: response.headers.get('cache-control') };
  } finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
}

test('returns records without caching and passes server credential only upstream', async () => {
  const records = [{ id: '1', name: 'Plan', beds: '3', galleries: [] }];
  const result = await request(async token => { assert.equal(token, 'test-credential'); return records; });
  assert.equal(result.status, 200);
  assert.equal(result.cache, 'no-store');
  assert.deepEqual(result.body, records);
});
test('supports empty results', async () => assert.deepEqual((await request(async () => [])).body, []));
test('rejects malformed records', async () => assert.equal((await request(async () => [{ id: '1' }])).status, 502));
test('missing configuration never calls upstream', async () => {
  const result = await request(async () => { throw Error('must not call upstream'); }, '');
  assert.equal(result.status, 503);
});
test('does not expose upstream credentials or raw errors', async () => {
  const result = await request(async () => { throw { status: 401, message: 'test-credential', data: { token: 'test-credential' } }; });
  assert.equal(result.status, 502);
  assert.match(result.body.error, /rejected access/);
  assert.ok(!JSON.stringify(result.body).includes('test-credential'));
});
test('distinguishes network policy blocks and rate limits', async () => {
  assert.match((await request(async () => { throw { status: 403, data: 'Domain forbidden' }; })).body.error, /network policy/);
  assert.equal((await request(async () => { throw { status: 429 }; })).status, 503);
});
test('bounds response time for stalled upstream', async () => {
  assert.equal((await request(() => new Promise(() => {}), 'test-credential', 10)).status, 502);
});

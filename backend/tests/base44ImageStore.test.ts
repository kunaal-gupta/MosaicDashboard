import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { pinnedImageLookup } from '../services/base44ImageStore.js';

const addresses = [
  { address: '8.8.8.8', family: 4 },
  { address: '2606:4700:4700::1111', family: 6 }
];
test('pinned lookup returns an address array when Node requests all addresses', () => {
  pinnedImageLookup(addresses)('images.test', { all: true }, (error, result) => {
    assert.equal(error, null);
    assert.deepEqual(result, addresses);
  });
});
test('pinned lookup supports single-address callbacks and explicit address families', () => {
  pinnedImageLookup(addresses)('images.test', { family: 6 }, (error, address, family) => {
    assert.equal(error, null);
    assert.equal(address, addresses[1].address);
    assert.equal(family, 6);
  });
  pinnedImageLookup(addresses)('images.test', { all: true, family: 4 }, (error, result) => {
    assert.equal(error, null);
    assert.deepEqual(result, [addresses[0]]);
  });
});
test('pinned lookup never falls back to DNS or private addresses', () => {
  pinnedImageLookup([{ address: '127.0.0.1', family: 4 }])(
    'images.test',
    { all: true },
    (error, result) => {
      assert.equal(error?.code, 'ENOTFOUND');
      assert.deepEqual(result, []);
    }
  );
});
test('Node family-autoselection receives the correct callback shape before connecting', async () => {
  // Wrap the real resolver used by the downloader, then end the connection
  // before any network traffic. The old string callback fails this assertion.
  let requestedAll = false;
  const socket = net.createConnection({
    host: 'images.test',
    port: 443,
    autoSelectFamily: true,
    lookup(host, options, callback) {
      requestedAll = options.all === true;
      pinnedImageLookup(addresses)(host, options, (error, result, family) => {
        assert.equal(error, null);
        assert.ok(Array.isArray(result));
        callback(
          Object.assign(new Error('Intentional test stop before connecting.'), {
            code: 'TEST_STOP'
          }),
          result,
          family
        );
      });
    }
  });
  const error = await new Promise<NodeJS.ErrnoException>((resolve) =>
    socket.once('error', resolve)
  );
  assert.equal(requestedAll, true);
  assert.equal(error.code, 'TEST_STOP');
  socket.destroy();
});

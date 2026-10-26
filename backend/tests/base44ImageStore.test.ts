import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {
  pinnedImageLookup,
  imageByteLimit,
  readImageBytes,
  Base44ImageStore,
  imageHash
} from '../services/base44ImageStore.js';
import { ReadableStream } from 'node:stream/web';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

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

test('Base44 image limit defaults to 50 MB and supports bounded server configuration', () => {
  assert.equal(imageByteLimit(''), 50 * 1024 * 1024);
  assert.equal(imageByteLimit('25'), 25 * 1024 * 1024);
  assert.equal(imageByteLimit('100'), 100 * 1024 * 1024);
  for (const value of ['0', '101', '-1', 'unlimited', '1.5'])
    assert.throws(() => imageByteLimit(value), /BASE44_IMAGE_MAX_MB/);
});
test('images larger than the former 10 MB cap are read, stored, and recognized as duplicates', async () => {
  const bytes = Buffer.alloc(12 * 1024 * 1024);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
  let offset = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.subarray(offset, offset + 1024 * 1024));
      offset += 1024 * 1024;
    }
  });
  const downloaded = await readImageBytes(body, imageByteLimit('50'));
  assert.equal(downloaded.length, bytes.length);
  const root = await mkdtemp(path.join(tmpdir(), 'radar-large-photo-test-'));
  try {
    await mkdir(path.join(root, 'staged'));
    const store = new Base44ImageStore(path.join(root, 'photos'));
    const staged = await store.stage(path.join(root, 'staged'), downloaded);
    const photo = await store.attach(staged.path, staged.hash);
    assert.equal(await store.hashStored(photo), imageHash(bytes));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test('streaming limit is enforced and cancels downloads even without Content-Length', async () => {
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.enqueue(Buffer.alloc(2 * 1024 * 1024));
    },
    cancel() {
      cancelled = true;
    }
  });
  await assert.rejects(readImageBytes(body, imageByteLimit('1')), /Image exceeds 1 MB/);
  assert.equal(cancelled, true);
});
test('raising the size limit does not bypass image signature checks', async () => {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(Buffer.from('<html>Not an image</html>'));
      controller.close();
    }
  });
  await assert.rejects(readImageBytes(body, imageByteLimit('50')), /not a supported/);
});

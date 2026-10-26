import { createHash, randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import type { LookupFunction } from 'node:net';
import { mkdir, readFile, writeFile, lstat, copyFile, unlink } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import type { ReadableStream } from 'node:stream/web';
import path from 'node:path';
import { Agent, ProxyAgent, fetch } from 'undici';

const MB = 1024 * 1024;
const MAX_STORED_BYTES = 100 * MB;
export function imageByteLimit(raw = process.env.BASE44_IMAGE_MAX_MB): number {
  const limit = raw?.trim() ? Number(raw) : 50;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error('BASE44_IMAGE_MAX_MB must be a whole number between 1 and 100.');
  }
  return limit * MB;
}
const sizeError = (limit: number) =>
  new Error(
    `Image exceeds ${limit / MB} MB. Increase backend BASE44_IMAGE_MAX_MB if needed (maximum 100 MB).`
  );
const blocked = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4]
] as [string, number][])
  blocked.addSubnet(network, prefix, 'ipv4');
const blockedV6 = new BlockList();
for (const [network, prefix] of [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20]
] as [string, number][])
  blockedV6.addSubnet(network, prefix, 'ipv6');
export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) return !blocked.check(address, 'ipv4');
  if (isIP(address) !== 6 || !/^[23]/i.test(address) || blockedV6.check(address, 'ipv6'))
    return false;
  return true;
}
export function validateImageUrl(
  raw: string,
  extraHosts = process.env.BASE44_IMAGE_ALLOWED_HOSTS || ''
): URL {
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443'))
    throw new Error('Images must use credential-free HTTPS URLs on port 443.');
  const hostname = url.hostname.toLowerCase();
  const allowed = [
    'base44.app',
    'base44.com',
    'supabase.co',
    'supabase.in',
    'supabase.net',
    ...extraHosts
      .split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean)
  ];
  if (isIP(hostname) && !isPublicAddress(hostname))
    throw new Error('Private image hosts are not allowed.');
  if (!allowed.some((host) => hostname === host || hostname.endsWith(`.${host}`)))
    throw new Error(
      `Image host ${hostname} is not allowed. Add the trusted host to BASE44_IMAGE_ALLOWED_HOSTS.`
    );
  return url;
}
export function imageExtension(bytes: Buffer): string {
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return 'png';
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'jpg';
  if (bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString()))
    return 'gif';
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString() === 'RIFF' &&
    bytes.subarray(8, 12).toString() === 'WEBP'
  )
    return 'webp';
  throw new Error('The download is not a supported JPG, PNG, WebP, or GIF image.');
}
export const imageHash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

// Node's family-autoselection requests all addresses. The callback shape must
// match options.all; returning a string in that mode yields ERR_INVALID_IP_ADDRESS.
export function pinnedImageLookup(
  addresses: { address: string; family: number }[]
): LookupFunction {
  return (_hostname, options, callback) => {
    const family = Number(options.family) || 0;
    const candidates = addresses.filter(
      (item) => (!family || item.family === family) && isPublicAddress(item.address)
    );
    if (!candidates.length) {
      callback(
        Object.assign(new Error('No validated public address is available for the image host.'), {
          code: 'ENOTFOUND'
        }),
        []
      );
      return;
    }
    if (options.all) callback(null, candidates);
    else callback(null, candidates[0].address, candidates[0].family);
  };
}

export async function readImageBytes(
  body: Pick<ReadableStream<Uint8Array>, 'getReader'>,
  maxBytes = imageByteLimit()
): Promise<Buffer> {
  const reader = body.getReader();
  const chunks: Buffer[] = [];
  let length = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      length += result.value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        throw sizeError(maxBytes);
      }
      chunks.push(Buffer.from(result.value));
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = Buffer.concat(chunks);
  imageExtension(bytes);
  return bytes;
}

export async function downloadImage(raw: string): Promise<Buffer> {
  let url = validateImageUrl(raw);
  const maxBytes = imageByteLimit();
  const signal = AbortSignal.timeout(60000);
  for (let redirect = 0; redirect < 4; redirect++) {
    const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
    let addresses: { address: string; family: number }[] = [];
    try {
      addresses = await lookup(url.hostname, { all: true });
    } catch {
      if (!proxy) throw new Error('Unable to resolve the image host.');
    }
    if (addresses.some((item) => !isPublicAddress(item.address)) || (!proxy && !addresses.length))
      throw new Error('The image host resolves to a private or reserved network.');
    // Pin direct DNS resolution to the addresses validated above. A configured
    // HTTPS egress proxy remains responsible for DNS on its supported route.
    const dispatcher = proxy
      ? new ProxyAgent(proxy)
      : new Agent({
          connect: {
            lookup: pinnedImageLookup(addresses)
          }
        });
    try {
      const response = await fetch(url, {
        dispatcher,
        signal,
        redirect: 'manual',
        headers: { Accept: 'image/jpeg,image/png,image/webp,image/gif' }
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        const location = response.headers.get('location');
        if (!location) throw new Error('Image redirect has no destination.');
        url = validateImageUrl(new URL(location, url).href);
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`Image download returned HTTP ${response.status}.`);
      }
      if (Number(response.headers.get('content-length') || 0) > maxBytes) {
        await response.body?.cancel();
        throw sizeError(maxBytes);
      }
      if (!response.body) throw new Error('Image response is empty.');
      return await readImageBytes(response.body, maxBytes);
    } catch (error) {
      if (error instanceof TypeError && error.message === 'fetch failed') {
        const code = (error.cause as { code?: unknown } | undefined)?.code;
        // Include only a diagnostic code, never request options or signed URLs.
        const diagnostic =
          typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? ` (${code})` : '';
        throw new Error(
          `Unable to download from ${url.hostname}${diagnostic}. Check backend connectivity, TLS trust, or proxy settings and retry.`
        );
      }
      throw error;
    } finally {
      await dispatcher.close();
    }
  }
  throw new Error('Too many image redirects.');
}

export class Base44ImageStore {
  constructor(readonly directory = path.join(process.cwd(), 'uploads', 'floor-plans')) {}
  private file(photoPath: string) {
    if (!/^\/uploads\/floor-plans\/[a-zA-Z0-9._-]+$/.test(photoPath))
      throw new Error('Invalid stored image path.');
    return path.join(this.directory, path.basename(photoPath));
  }
  async hashStored(photoPath: string): Promise<string | undefined> {
    try {
      const file = this.file(photoPath);
      const stat = await lstat(file);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size > MAX_STORED_BYTES) return;
      // Hash all supported stored sizes even if the configured download limit
      // is subsequently reduced. Stream the file to keep hashing memory bounded.
      const hash = createHash('sha256');
      let length = 0;
      for await (const chunk of createReadStream(file)) {
        length += chunk.length;
        if (length > MAX_STORED_BYTES) return;
        hash.update(chunk);
      }
      return hash.digest('hex');
    } catch {
      return undefined;
    }
  }
  async stage(directory: string, bytes: Buffer): Promise<{ path: string; hash: string }> {
    const hash = imageHash(bytes);
    const file = path.join(directory, `${hash}.${imageExtension(bytes)}`);
    await writeFile(file, bytes, { flag: 'w', mode: 0o600 });
    return { path: file, hash };
  }
  async attach(staged: string, expectedHash: string): Promise<string> {
    const bytes = await readFile(staged);
    if (imageHash(bytes) !== expectedHash)
      throw new Error('Staged image integrity check failed. Refresh the preview.');
    await mkdir(this.directory, { recursive: true });
    const name = `base44-${randomUUID()}.${imageExtension(bytes)}`;
    await copyFile(staged, path.join(this.directory, name));
    return `/uploads/floor-plans/${name}`;
  }
  async remove(photoPath: string) {
    await unlink(this.file(photoPath)).catch(() => {});
  }
}

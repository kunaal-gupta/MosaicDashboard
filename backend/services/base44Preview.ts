import { createClient } from '@base44/sdk';
import type { RequestHandler } from 'express';

type LoadPlans = (token: string) => Promise<unknown>;
export async function loadAllBase44FloorPlans(token: string) {
  const client = createClient({ appId: '6a753a674c4cc993fb2a2cbb', token });
  return fetchAllBase44Pages((sort, limit, skip) =>
    client.entities.FloorPlan.list(sort, limit, skip)
  );
}
export async function fetchAllBase44Pages(
  list: (sort: string, limit: number, skip: number) => Promise<unknown>
) {
  const records: { id: string; name: string; [key: string]: unknown }[] = [];
  const ids = new Set<string>();
  for (let skip = 0; skip < 100000; skip += 100) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const page = await Promise.race([
      list('id', 100, skip),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Base44 request timed out.')), 25000);
      })
    ]).finally(() => clearTimeout(timer));
    if (!Array.isArray(page)) throw new Error('Unexpected Base44 response.');
    for (const record of page) {
      if (
        !record ||
        typeof record.id !== 'string' ||
        typeof record.name !== 'string' ||
        ids.has(record.id)
      )
        throw new Error('Invalid or repeated Base44 page.');
      ids.add(record.id);
      records.push(record);
    }
    if (page.length < 100) return records;
  }
  throw new Error('Base44 returned too many records to safely preview.');
}
const loadPlans: LoadPlans = loadAllBase44FloorPlans;

export function createBase44PreviewHandler(
  load: LoadPlans = loadPlans,
  getToken = () => process.env.BASE44_ACCESS_TOKEN,
  timeoutMs = 25000
): RequestHandler {
  let pending: Promise<unknown> | null = null;
  return async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getToken();
    if (!token) {
      res
        .status(503)
        .json({ error: 'Configure BASE44_ACCESS_TOKEN on the backend server to enable fetching.' });
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!pending)
        pending = Promise.resolve()
          .then(() => load(token))
          .finally(() => {
            pending = null;
          });
      const records = await Promise.race([
        pending,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
        })
      ]);
      if (
        !Array.isArray(records) ||
        !records.every((row) => row && typeof row.id === 'string' && typeof row.name === 'string')
      ) {
        res.status(502).json({ error: 'Base44 returned an unexpected floor-plan response.' });
        return;
      }
      res.json(records);
    } catch (error) {
      // Never expose upstream errors, headers or credential-bearing requests.
      const upstream = error as { status?: number; data?: unknown };
      const message =
        upstream.data === 'Domain forbidden'
          ? 'The environment network policy blocks Base44. Allow base44.app, then retry.'
          : upstream.status === 401 || upstream.status === 403
            ? 'Base44 rejected access. Check the server token and its FloorPlan permissions.'
            : upstream.status === 429
              ? 'Base44 rate limit reached. Please try again later.'
              : 'Unable to reach Base44. Check server connectivity and try again.';
      res.status(upstream.status === 429 ? 503 : 502).json({ error: message });
    } finally {
      clearTimeout(timer);
    }
  };
}

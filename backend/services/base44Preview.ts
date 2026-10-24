import { createClient } from '@base44/sdk';
import type { RequestHandler } from 'express';

type LoadPlans = (token: string) => Promise<unknown>;
const loadPlans: LoadPlans = token => createClient({ appId: '6a753a674c4cc993fb2a2cbb', token }).entities.FloorPlan.list();

export function createBase44PreviewHandler(
  load: LoadPlans = loadPlans,
  getToken = () => process.env.BASE44_ACCESS_TOKEN,
  timeoutMs = 25000
): RequestHandler {
  let pending: Promise<unknown> | null = null;
  return async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = getToken();
    if (!token) { res.status(503).json({ error: 'Configure BASE44_ACCESS_TOKEN on the backend server to enable fetching.' }); return; }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!pending) pending = Promise.resolve().then(() => load(token)).finally(() => { pending = null; });
      const records = await Promise.race([pending, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
      })]);
      if (!Array.isArray(records) || !records.every(row => row && typeof row.id === 'string' && typeof row.name === 'string')) {
        res.status(502).json({ error: 'Base44 returned an unexpected floor-plan response.' }); return;
      }
      res.json(records);
    } catch (error) {
      // Never expose upstream errors, headers or credential-bearing requests.
      const upstream = error as { status?: number; data?: unknown };
      const message = upstream.data === 'Domain forbidden'
        ? 'The environment network policy blocks Base44. Allow base44.app, then retry.'
        : upstream.status === 401 || upstream.status === 403
          ? 'Base44 rejected access. Check the server token and its FloorPlan permissions.'
          : upstream.status === 429
            ? 'Base44 rate limit reached. Please try again later.'
            : 'Unable to reach Base44. Check server connectivity and try again.';
      res.status(upstream.status === 429 ? 503 : 502).json({ error: message });
    } finally { clearTimeout(timer); }
  };
}

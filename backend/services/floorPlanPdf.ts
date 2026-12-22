import { lookup } from 'node:dns/promises';
import { Agent, ProxyAgent, fetch } from 'undici';
import type { Pool, PoolClient } from 'pg';
import { isPublicAddress, pinnedImageLookup } from './base44ImageStore.js';

export const FLOOR_PLAN_PDF_SCHEMA = `
  ALTER TABLE public.floor_plans
    ADD COLUMN IF NOT EXISTS floor_plan_pdf_path TEXT,
    ADD COLUMN IF NOT EXISTS floor_plan_pdf_name TEXT;

  CREATE TABLE IF NOT EXISTS public.floor_plan_pdfs (
    floor_plan_id UUID PRIMARY KEY REFERENCES public.floor_plans(floor_plan_id) ON DELETE CASCADE,
    contents BYTEA NOT NULL,
    source_url TEXT
  );
`;

export const MAX_FLOOR_PLAN_PDF_BYTES = 20 * 1024 * 1024;
export const floorPlanPdfPath = (id: string) => `/api/inventory/floor-plan-pdf/${id}`;

export function assertFloorPlanPdf(bytes: Buffer) {
  if (bytes.length > MAX_FLOOR_PLAN_PDF_BYTES) throw new Error('Floor plan PDFs must be 20 MB or smaller.');
  if (!/^%PDF-[12]\.\d/.test(bytes.subarray(0, 8).toString()) ||
      !bytes.subarray(-2048).includes('%%EOF')) {
    throw new Error('The floor-plan file is not a valid PDF.');
  }
}

function trustedPdfUrl(raw: string) {
  const url = new URL(raw);
  const trustedHosts = [
    'drive.google.com', 'drive.usercontent.google.com', 'googleusercontent.com',
    'dropbox.com', 'dropboxusercontent.com', 'base44.app', 'base44.com',
    'supabase.co', 'supabase.in', 'supabase.net',
    ...(process.env.FLOOR_PLAN_PDF_ALLOWED_HOSTS || '').split(',').map(host => host.trim().toLowerCase()).filter(Boolean)
  ];
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !trustedHosts.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`))) {
    throw new Error('The PDF source must use HTTPS on a trusted host.');
  }
  return url;
}

export async function downloadFloorPlanPdf(raw: string): Promise<Buffer> {
  let url = trustedPdfUrl(raw);
  if (url.hostname === 'drive.google.com') {
    const id = url.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)?.[1] || url.searchParams.get('id');
    if (id && /^[a-zA-Z0-9_-]+$/.test(id)) {
      const params = new URLSearchParams({ id, export: 'download', confirm: 't' });
      const resourceKey = url.searchParams.get('resourcekey');
      if (resourceKey) params.set('resourcekey', resourceKey);
      url = new URL(`https://drive.usercontent.google.com/download?${params}`);
    }
  } else if (url.hostname === 'www.dropbox.com' || url.hostname === 'dropbox.com') {
    url.searchParams.delete('raw');
    url.searchParams.set('dl', '1');
  }

  const signal = AbortSignal.timeout(20000);
  for (let redirects = 0; redirects < 5; redirects++) {
    const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
    const addresses = await lookup(url.hostname, { all: true }).catch(() => []);
    if (addresses.some(({ address }) => !isPublicAddress(address)) || (!proxy && !addresses.length)) {
      throw new Error('The PDF host has no validated public address.');
    }
    const dispatcher = proxy ? new ProxyAgent(proxy) : new Agent({ connect: { lookup: pinnedImageLookup(addresses) } });
    try {
      const response = await fetch(url, { redirect: 'manual', signal, dispatcher, headers: { Accept: 'application/pdf' } });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        const location = response.headers.get('location');
        if (!location) throw new Error('The PDF redirect has no destination.');
        url = trustedPdfUrl(new URL(location, url).href);
        continue;
      }
      if (!response.ok || !response.body) {
        await response.body?.cancel();
        throw new Error(`The PDF source returned HTTP ${response.status}.`);
      }
      const reader = response.body.getReader();
      const chunks: Buffer[] = [];
      let length = 0;
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          length += value.byteLength;
          if (length > MAX_FLOOR_PLAN_PDF_BYTES) {
            await reader.cancel();
            throw new Error('Floor plan PDFs must be 20 MB or smaller.');
          }
          chunks.push(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
      }
      const bytes = Buffer.concat(chunks);
      assertFloorPlanPdf(bytes);
      return bytes;
    } finally {
      await dispatcher.destroy();
    }
  }
  throw new Error('The PDF source redirected too many times.');
}

export async function storeFloorPlanPdf(
  client: PoolClient, id: string, bytes: Buffer, filename: string, sourceUrl: string | null = null,
) {
  assertFloorPlanPdf(bytes);
  await client.query(
    `INSERT INTO public.floor_plan_pdfs (floor_plan_id, contents, source_url)
     VALUES ($1, $2, $3)
     ON CONFLICT (floor_plan_id) DO UPDATE SET contents = EXCLUDED.contents, source_url = EXCLUDED.source_url`,
    [id, bytes, sourceUrl]
  );
  const { rows } = await client.query(
    `UPDATE public.floor_plans SET floor_plan_pdf_path = $2, floor_plan_pdf_name = $3,
     floor_plan_url = NULL, updated_at = now() WHERE floor_plan_id = $1 RETURNING *`,
    [id, floorPlanPdfPath(id), filename]
  );
  return rows[0];
}

export async function convertLegacyFloorPlanPdfs(pool: Pool, download = downloadFloorPlanPdf) {
  const { rows } = await pool.query<{ floor_plan_id: string; floor_plan_url: string; model_type: string }>(
    `SELECT floor_plan_id, floor_plan_url, model_type FROM public.floor_plans
     WHERE NULLIF(trim(floor_plan_url), '') IS NOT NULL AND NULLIF(trim(floor_plan_pdf_path), '') IS NULL
     ORDER BY floor_plan_id`
  );
  for (const plan of rows) {
    try {
      const bytes = await download(plan.floor_plan_url.trim());
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rowCount } = await client.query(
          `SELECT 1 FROM public.floor_plans WHERE floor_plan_id = $1 AND floor_plan_url = $2
           AND NULLIF(trim(floor_plan_pdf_path), '') IS NULL FOR UPDATE`,
          [plan.floor_plan_id, plan.floor_plan_url]
        );
        if (rowCount) await storeFloorPlanPdf(client, plan.floor_plan_id, bytes, `${plan.model_type}.pdf`, plan.floor_plan_url);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch {
      console.warn(`Legacy floor-plan PDF could not be copied for model ID ${plan.floor_plan_id}.`);
    }
  }
}

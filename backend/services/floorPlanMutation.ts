import { assertFloorPlanPdf, downloadFloorPlanPdf, MAX_FLOOR_PLAN_PDF_BYTES, storeFloorPlanPdf } from './floorPlanPdf.js';
import type { Pool } from 'pg';
import { buildInsertQuery, buildUpdateQuery } from '../util/sqlBuilder.js';
import {
  normalizeFloorPlanInteriors,
  interiorPhotoPaths,
  removedFloorPlanPhotos
} from './floorPlanInteriors.js';
import { normalizeName } from './base44SyncModel.js';

export const parseModelPhotos = (value: unknown): string[] => {
  let photos = value;
  if (typeof photos === 'string') {
    try {
      photos = JSON.parse(photos);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(photos)) return [];
  return [
    ...new Set(
      photos
        .map(String)
        .map((photo) => photo.trim())
        .filter((photo) => /^\/uploads\/floor-plans\/[a-zA-Z0-9._-]+$/.test(photo))
    )
  ];
};
// Manual edits and Base44 imports share the same transaction lock. Otherwise a
// differently cased manual creation could race a sync creation after matching.
export async function saveFloorPlan(pool: Pool, body: Record<string, unknown>, id?: string) {
  const { pdf_upload: pdfUpload, pdf_source_url: pdfSource, ...data } = body;
  const sourceUrl = typeof pdfSource === 'string' && pdfSource.trim() ? pdfSource.trim() : undefined;
  const importedPdf = sourceUrl && pdfUpload === undefined ? await downloadFloorPlanPdf(sourceUrl) : undefined;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('radar-base44-sync'))");
    const current = id
      ? (
          await client.query('SELECT * FROM public.floor_plans WHERE floor_plan_id=$1 FOR UPDATE', [
            id
          ])
        ).rows[0]
      : undefined;
    if (id && !current) throw new Error('Floor plan not found.');
    let pdf: { bytes: Buffer; name: string } | undefined;
    if (pdfUpload !== undefined) {
      const upload = pdfUpload as { data?: unknown; name?: unknown } | null;
      if (typeof upload?.data !== 'string' || typeof upload.name !== 'string' ||
          upload.data.length > 4 * Math.ceil(MAX_FLOOR_PLAN_PDF_BYTES / 3)) {
        throw new Error('Select a floor plan PDF of 20 MB or smaller.');
      }
      const bytes = Buffer.from(upload.data, 'base64');
      assertFloorPlanPdf(bytes);
      pdf = { bytes, name: upload.name.trim().slice(0, 255) || 'floor-plan.pdf' };
    }
    if (!id || (data.model_type !== undefined && data.model_type !== current.model_type)) {
      if (typeof data.model_type !== 'string' || !normalizeName(data.model_type))
        throw new Error('A floor-plan model name is required.');
      const names = (await client.query('SELECT floor_plan_id, model_type FROM public.floor_plans'))
        .rows;
      if (
        names.some(
          (row) =>
            row.floor_plan_id !== id &&
            normalizeName(row.model_type) === normalizeName(data.model_type as string)
        )
      )
        throw new Error('A floor plan with this normalized model name already exists.');
    }
    const photos = parseModelPhotos(
      data.photo_paths === undefined ? current?.photo_paths : data.photo_paths
    );
    const interiors = normalizeFloorPlanInteriors(
      data.interiors === undefined ? current?.interiors : data.interiors
    );
    data.photo_paths = JSON.stringify(photos);
    data.interiors = JSON.stringify(interiors);
    const removed = current
      ? removedFloorPlanPhotos(
          { photos: parseModelPhotos(current.photo_paths), interiors: current.interiors },
          { photos, interiors }
        )
      : [];
    const statement = id
      ? buildUpdateQuery('floor_plans', id, data)
      : buildInsertQuery('floor_plans', data);
    let row = (await client.query(statement.query, statement.values)).rows[0];
    if (pdf) row = await storeFloorPlanPdf(client, row.floor_plan_id, pdf.bytes, pdf.name);
    else if (importedPdf) row = await storeFloorPlanPdf(client, row.floor_plan_id, importedPdf, `${row.model_type}.pdf`, sourceUrl);
    await client.query('COMMIT');
    return { row, removed };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
export async function deleteFloorPlan(pool: Pool, id: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('radar-base44-sync'))");
    const current = (
      await client.query(
        'SELECT photo_paths, interiors FROM public.floor_plans WHERE floor_plan_id=$1 FOR UPDATE',
        [id]
      )
    ).rows[0];
    await client.query('DELETE FROM public.floor_plans WHERE floor_plan_id=$1', [id]);
    await client.query('COMMIT');
    return current
      ? [
          ...new Set([
            ...parseModelPhotos(current.photo_paths),
            ...interiorPhotoPaths(current.interiors)
          ])
        ]
      : [];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

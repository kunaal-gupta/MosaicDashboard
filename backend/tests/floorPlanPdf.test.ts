import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import type { Pool } from 'pg';
import { convertLegacyFloorPlanPdfs, FLOOR_PLAN_PDF_SCHEMA, floorPlanPdfPath } from '../services/floorPlanPdf.js';
import { FLOOR_PLAN_INTERIORS_SCHEMA } from '../services/floorPlanInteriorsSchema.js';
import { saveFloorPlan } from '../services/floorPlanMutation.js';
import { fetchPublicModelCount, fetchPublicModels } from '../services/modelCatalogue.js';
import { fetchListingMedia } from '../services/listingMedia.js';

test('PDF conversion and replacement persist bytes while visibility only affects the catalogue', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE public.floor_plans (
        floor_plan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        model_type TEXT NOT NULL, floor_plan_url TEXT, builder TEXT,
        hidden_from_models BOOLEAN NOT NULL DEFAULT FALSE,
        photo_paths JSONB, interiors JSONB,
        beds INT, baths NUMERIC, size NUMERIC, starting_price NUMERIC, condo_fees NUMERIC,
        property_class TEXT, den_level TEXT, side_entry BOOLEAN, landscaped BOOLEAN,
        zero_lot_line BOOLEAN, garage_type TEXT, building_type TEXT, property_style TEXT,
        flooring TEXT, basement TEXT, tour_3d_url TEXT, updated_at TIMESTAMPTZ
      );
      CREATE TABLE public.properties (model TEXT, property_builder TEXT);
      INSERT INTO public.properties VALUES ('Fen', 'Inferred Builder');
      INSERT INTO public.floor_plans (model_type, floor_plan_url, builder)
        VALUES ('Fen', 'https://example.test/plan.pdf', 'Selected Builder');
    `);
    await db.exec(FLOOR_PLAN_INTERIORS_SCHEMA);
    await db.exec(FLOOR_PLAN_PDF_SCHEMA);
    await db.exec(FLOOR_PLAN_PDF_SCHEMA);
    const query = db.query.bind(db);
    const client = { query, release() {} };
    const pool = { query, connect: async () => client } as unknown as Pool;
    const original = Buffer.from('%PDF-1.7\noriginal PDF\n%%EOF\n');
    let copies = 0;
    const download = async (url: string) => {
      assert.equal(url, 'https://example.test/plan.pdf');
      copies++;
      return original;
    };
    await convertLegacyFloorPlanPdfs(pool, download);
    await convertLegacyFloorPlanPdfs(pool, download);
    assert.equal(copies, 1);

    const [visible] = await fetchPublicModels(pool);
    const id = visible.id;
    const path = floorPlanPdfPath(id);
    assert.deepEqual(visible.builders, ['Selected Builder']);
    assert.equal(visible.media.floorPlanUrl, path);
    assert.equal(await fetchPublicModelCount(pool), 1);
    assert.deepEqual(Buffer.from((await db.query<{ contents: Uint8Array }>('SELECT contents FROM floor_plan_pdfs')).rows[0].contents), original);

    await saveFloorPlan(pool, { hidden_from_models: true }, id);
    assert.deepEqual(await fetchPublicModels(pool), []);
    assert.equal(await fetchPublicModelCount(pool), 0);
    assert.equal((await fetchListingMedia(pool, 'Fen')).floorPlanUrl, path);

    const replacement = Buffer.from('%PDF-1.7\nreplacement PDF\n%%EOF\n');
    const { row } = await saveFloorPlan(pool, {
      hidden_from_models: false,
      pdf_upload: { name: 'new.pdf', data: replacement.toString('base64') }
    }, id);
    assert.equal(row.floor_plan_url, null);
    assert.equal(row.floor_plan_pdf_name, 'new.pdf');
    assert.equal(await fetchPublicModelCount(pool), 1);
    await assert.rejects(saveFloorPlan(pool, { pdf_upload: { name: 'wrong.pdf', data: 'aGVsbG8=' } }, id), /not a valid PDF/);
    assert.deepEqual(Buffer.from((await db.query<{ contents: Uint8Array }>('SELECT contents FROM floor_plan_pdfs')).rows[0].contents), replacement);
  } finally {
    await db.close();
  }
});

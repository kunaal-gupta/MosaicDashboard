import {createCommunityMarketHandler} from './createCommunityMarketHandler.js';
import { createSimilarPropertiesHandler } from './createSimilarPropertiesHandler.js';
import { createListingPhotoHandler } from './createListingPhotoHandler.js';
import express from 'express';
import { pool } from '../db.js';
import { fetchListingMedia, ListingThumbnails } from '../services/listingMedia.js';
import { getInventoryGroupedByCommunity } from '../services/inventoryService.js';

const router = express.Router();
router.get('/community-market', createCommunityMarketHandler(pool));

const thumbnails = new ListingThumbnails();
router.get('/floor-plan-pdf/:id', async (req, res) => {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(req.params.id)) return res.sendStatus(404);
  try {
    const { rows } = await pool.query<{ contents: Buffer }>(
      'SELECT contents FROM public.floor_plan_pdfs WHERE floor_plan_id = $1',
      [req.params.id]
    );
    if (!rows[0]) return res.sendStatus(404);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="floor-plan.pdf"',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    }).send(rows[0].contents);
  } catch {
    res.sendStatus(500);
  }
});

router.get('/model-gallery', async (req, res) => {
  const model = typeof req.query.model === 'string' ? req.query.model.trim() : '';
  if (!model || model.length > 200)
    return res.status(400).json({ error: 'A model name is required.' });
  const interior = typeof req.query.interior === 'string' ? req.query.interior.trim() : '';
  if (
    interior.length > 100 ||
    (req.query.interior !== undefined && typeof req.query.interior !== 'string')
  )
    return res.status(400).json({ error: 'Invalid interior name.' });
  const builder = typeof req.query.builder === 'string' ? req.query.builder.trim() : '';
  if (builder.length > 200 || (req.query.builder !== undefined && typeof req.query.builder !== 'string'))
    return res.status(400).json({ error: 'Invalid builder name.' });
  try {
    res.setHeader('Cache-Control', 'no-cache');
    res.json(await fetchListingMedia(pool, model, interior, builder));
  } catch {
    res.status(500).json({ error: 'Listing photos are temporarily unavailable.' });
  }
});
router.get('/photo', createListingPhotoHandler(thumbnails));
router.get('/:propertyId/similar', createSimilarPropertiesHandler(pool));

router.get('/', async (_req, res) => {
  try {
    const inventory = await getInventoryGroupedByCommunity('inventory');
    const publicInventory = Object.fromEntries(
      Object.entries(inventory)
        .map(([community, items]) => [
          community,
          items.filter(
            (item: any) =>
              item.isOurInventory === true && item.status !== 'Sold' && item.status !== 'Expired'
          )
        ])
        .filter(([, items]) => (items as any[]).length > 0)
    );

    res.json(publicInventory);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

export default router;

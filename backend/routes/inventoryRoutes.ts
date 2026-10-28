import express from 'express';
import { pool } from '../db.js';
import { fetchListingMedia, ListingThumbnails } from '../services/listingMedia.js';
import { getInventoryGroupedByCommunity } from '../services/inventoryService.js';

const router = express.Router();

const thumbnails = new ListingThumbnails();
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
router.get('/photo', async (req, res) => {
  const photo = typeof req.query.file === 'string' ? req.query.file : '';
  const width = Number(req.query.width || 960);
  if (
    !/^\/uploads\/floor-plans\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*\.(jpe?g|png|webp|gif)$/i.test(photo) ||
    ![480, 960, 1600].includes(width)
  )
    return res.status(400).json({ error: 'Invalid photo request.' });
  try {
    const file = await thumbnails.get(photo, width);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.type('image/webp').sendFile(file);
  } catch {
    res.status(404).json({ error: 'Photo unavailable.' });
  }
});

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

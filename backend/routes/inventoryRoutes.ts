import express from 'express';
import { getInventoryGroupedByCommunity } from '../services/inventoryService.js';

const router = express.Router();

router.get('/', async (_req, res) => {
  try {
    const inventory = await getInventoryGroupedByCommunity();
        console.log('hii inventory');

    console.log('Fetched inventory:', inventory);
    res.json(inventory);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

export default router;

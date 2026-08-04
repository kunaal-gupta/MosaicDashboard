import express from 'express';
import { getInventoryGroupedByCommunity } from '../services/inventoryService.js';

const router = express.Router();

router.get('/', async (_req, res) => {
  try {
    const inventory = await getInventoryGroupedByCommunity('inventory');
    const publicInventory = Object.fromEntries(
      Object.entries(inventory)
        .map(([community, items]) => [
          community,
          items.filter((item: any) =>
            item.isOurInventory === true &&
            item.status !== 'Sold' &&
            item.status !== 'Expired'
          ),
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

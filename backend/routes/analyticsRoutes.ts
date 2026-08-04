import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getInventoryGroupedByCommunity } from '../services/inventoryService.js';

const router = express.Router();

router.get('/', requireAuth, async (_req, res) => {
  try {
    const analytics = await getInventoryGroupedByCommunity('analytics');
    res.json(analytics);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

export default router;

import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { pool } from '../db.js';
import { getInventoryGroupedByCommunity } from '../services/inventoryService.js';

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query(`SELECT settings_value->>'analytics' AS restricted FROM public.site_settings WHERE settings_key = 'section_access' LIMIT 1`);
    const restricted = result.rows[0]?.restricted !== 'false';
    if (restricted) return requireAuth(req, res, next);
    next();
  } catch (error) {
    next(error);
  }
}, async (_req, res) => {
  try {
    const analytics = await getInventoryGroupedByCommunity();
    res.json(analytics);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

export default router;

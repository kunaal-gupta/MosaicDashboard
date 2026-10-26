import express from 'express';
import { pool } from '../db.js';
import { fetchPublicModels } from '../services/modelCatalogue.js';
const router = express.Router();
router.get('/', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-cache');
    res.json(await fetchPublicModels(pool));
  } catch {
    res.status(500).json({ error: 'Models are temporarily unavailable. Please try again.' });
  }
});
export default router;

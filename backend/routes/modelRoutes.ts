import express from 'express';
import { pool } from '../db.js';
import { fetchPublicModels, fetchPublicModelCount } from '../services/modelCatalogue.js';
const router = express.Router();
router.get('/count', async (_req,res)=>{
  try {res.setHeader('Cache-Control','no-store');res.json({count:await fetchPublicModelCount(pool)});}
  catch {res.status(500).json({error:'Model count is temporarily unavailable.'});}
});
router.get('/',  async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    res.json(await fetchPublicModels(pool));
  } catch {
    res.status(500).json({ error: 'Models are temporarily unavailable. Please try again.' });
  }
});
export default router;

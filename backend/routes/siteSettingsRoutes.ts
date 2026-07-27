import express from 'express';
import { pool } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';

const router = express.Router();
const defaults = { inventory: false, analytics: true, search: false, hotlist: false };
const keys = Object.keys(defaults) as Array<keyof typeof defaults>;

router.get('/access', async (_req, res) => {
  const result = await pool.query(`SELECT settings_value FROM public.site_settings WHERE settings_key = 'section_access' LIMIT 1`);
  res.json({ ...defaults, ...(result.rows[0]?.settings_value ?? {}) });
});

router.put('/access', requireAuth, requireSuperAdmin, async (req, res) => {
  const invalid = keys.some((key) => typeof req.body?.[key] !== 'boolean');
  if (invalid) return res.status(400).json({ error: 'Every section access value must be a boolean.' });

  const settings = Object.fromEntries(keys.map((key) => [key, req.body[key]]));
  await pool.query(
    `INSERT INTO public.site_settings (settings_key, settings_value, updated_at)
     VALUES ('section_access', $1::jsonb, now())
     ON CONFLICT (settings_key) DO UPDATE SET settings_value = EXCLUDED.settings_value, updated_at = now()`,
    [JSON.stringify(settings)]
  );
  res.json(settings);
});

export default router;

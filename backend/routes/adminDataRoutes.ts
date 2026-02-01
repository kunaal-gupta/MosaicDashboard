import express from 'express';
import multer from 'multer';
import { pool } from '../db.js';
import { parseCSV } from '../util/csvParser.js';
import { requireSuperAdmin } from '../middleware/auth.js';
import { buildInsertQuery, buildUpdateQuery } from '../util/sqlBuilder.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

const ALLOWED_TABLES = [
  'users',
  'agencies',
  'properties',
  'transactions'
];

const pkMap = {
  users: 'userid',
  agencies: 'agency_id',
  properties: 'property_id',
  transactions: 'transaction_id'
};

/* ---------- READ ALL ---------- */
router.get('/:table', requireSuperAdmin, async (req, res) => {
  const { table } = req.params;
  if (!ALLOWED_TABLES.includes(table)) return res.status(400).json({ error: 'Invalid table' });

  const result = await pool.query(`SELECT * FROM public.${table} ORDER BY created_at DESC NULLS LAST`);
  res.json(result.rows);
});

/* ---------- INSERT ONE ---------- */
router.post('/:table', requireSuperAdmin, async (req, res) => {
  try {
    const { table } = req.params;
    const { query, values } = buildInsertQuery(table, req.body);
    const result = await pool.query(query, values);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message, code: err.code });
  }
});

/* ---------- UPDATE ---------- */
router.put('/:table/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { table, id } = req.params;
    const { query, values } = buildUpdateQuery(table, id, req.body);
    const result = await pool.query(query, values);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/* ---------- DELETE ---------- */
router.delete('/:table/:id', requireSuperAdmin, async (req, res) => {
  const { table, id } = req.params;
  const pk = pkMap[table];

  await pool.query(`DELETE FROM public.${table} WHERE ${pk} = $1`, [id]);
  res.json({ success: true });
});

/* ---------- BULK UPLOAD ---------- */
router.post('/:table/bulk', requireSuperAdmin, upload.single('file'), async (req, res) => {
  const rows = parseCSV(req.file.buffer.toString());

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const row of rows) {
      const { query, values } = buildInsertQuery(req.params.table, row);
      await client.query(query, values);
    }

    await client.query('COMMIT');
    res.json({ success: true, inserted: rows.length });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

export default router;

import express from 'express';
import multer from 'multer';
import { pool } from '../db.js';
import { parseCSV } from '../util/csvParser.js';
// ✅ CORRECT — no extension
import { requireAuth, requireSuperAdmin } from '../middleware/auth';
import { buildInsertQuery, buildUpdateQuery } from '../util/sqlBuilder.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

type AdminTable = 'users' | 'agencies' | 'properties' | 'transactions';

const ALLOWED_TABLES: AdminTable[] = [
  'users',
  'agencies',
  'properties',
  'transactions'
];

const pkMap: Record<AdminTable, string> = {
  users: 'userid',
  agencies: 'agency_id',
  properties: 'property_id',
  transactions: 'transaction_id'
};

const getErrorMessage = (err: unknown) =>
  err instanceof Error ? err.message : 'Unknown error';

const getErrorCode = (err: unknown) =>
  typeof err === 'object' && err !== null && 'code' in err
    ? (err as any).code
    : undefined;

/* ---------- READ ALL ---------- */
router.get('/:table', requireAuth, requireSuperAdmin, async (req, res) => {
  const table = req.params.table as AdminTable;

  if (!ALLOWED_TABLES.includes(table)) {
    return res.status(400).json({ error: 'Invalid table' });
  }

  const result = await pool.query(
    `SELECT * FROM public.${table} ORDER BY created_at DESC NULLS LAST`
  );

  res.json(result.rows);
});

/* ---------- INSERT ONE ---------- */
router.post('/:table', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const table = req.params.table as AdminTable;
    const { query, values } = buildInsertQuery(table, req.body);
    const result = await pool.query(query, values);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(400).json({
      error: getErrorMessage(err),
      code: getErrorCode(err)
    });
  }
});

/* ---------- UPDATE ---------- */
router.put('/:table/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const table = req.params.table as AdminTable;
const id = Array.isArray(req.params.id)
  ? req.params.id[0]
  : req.params.id;
    const { query, values } = buildUpdateQuery(table, id, req.body);
    const result = await pool.query(query, values);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: getErrorMessage(err) });
  }
});

/* ---------- DELETE ---------- */
router.delete('/:table/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const table = req.params.table as AdminTable;
  const { id } = req.params;

  if (!ALLOWED_TABLES.includes(table)) {
    return res.status(400).json({ error: 'Invalid table' });
  }

  const pk = pkMap[table];
  await pool.query(`DELETE FROM public.${table} WHERE ${pk} = $1`, [id]);

  res.json({ success: true });
});

/* ---------- BULK UPLOAD ---------- */
router.post(
  '/:table/bulk',
  requireAuth,
  requireSuperAdmin,
  upload.single('file'),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }

    const table = req.params.table as AdminTable;
    const rows = parseCSV(req.file.buffer.toString());

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      for (const row of rows) {
        const { query, values } = buildInsertQuery(table, row);
        await client.query(query, values);
      }

      await client.query('COMMIT');
      res.json({ success: true, inserted: rows.length });
    } catch (err) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: getErrorMessage(err) });
    } finally {
      client.release();
    }
  }
);

export default router;

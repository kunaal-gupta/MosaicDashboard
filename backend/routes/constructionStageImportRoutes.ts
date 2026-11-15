import { Router } from 'express';
import multer from 'multer';
import { pool } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { applyStageImport, previewStageRows, readStageWorkbook, STAGE_IMPORT_PROPERTIES_QUERY } from '../services/constructionStageImport.js';

const router = Router();
router.use(requireAuth, requireSuperAdmin);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });
router.post('/preview', (req, res) => {
  upload.single('file')(req, res, async (uploadError) => {
    if (uploadError) return res.status(400).json({ error: uploadError.code === 'LIMIT_FILE_SIZE' ? 'Workbook must be 10 MB or smaller' : 'Could not read uploaded file' });
    if (!req.file || !/\.xlsx$/i.test(req.file.originalname)) return res.status(400).json({ error: 'Choose an .xlsx workbook' });
    try {
      const source = await readStageWorkbook(req.file.buffer);
      const { rows: properties } = await pool.query(STAGE_IMPORT_PROPERTIES_QUERY);
      const rows = previewStageRows(source.rows, properties);
      res.json({ fileName: req.file.originalname, rows, ignoredSheets: source.ignoredSheets });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Could not preview workbook' });
    }
  });
});
router.post('/apply', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE properties IN SHARE ROW EXCLUSIVE MODE');
    await client.query('LOCK TABLE transactions IN SHARE ROW EXCLUSIVE MODE');
    const result = await applyStageImport(client, req.body?.rows);
    await client.query('COMMIT');
    res.json(result);
  } catch (error) {
    await client.query('ROLLBACK');
    res.status(409).json({ error: error instanceof Error ? error.message : 'Import failed; no stages were updated' });
  } finally { client.release(); }
});
export default router;

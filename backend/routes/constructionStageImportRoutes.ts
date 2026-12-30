import { Router } from 'express';
import multer from 'multer';
import { pool } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { applyStageImport, previewVarianceSheet, readStageWorkbook, validateOtherLots, validateStageInput, STAGE_IMPORT_PROPERTIES_QUERY } from '../services/constructionStageImport.js';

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
      res.json({ fileName: req.file.originalname, ...previewVarianceSheet(source.rows, properties, source.otherLots), ignoredSheets: source.ignoredSheets, otherLots: source.otherLots });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Could not preview workbook' });
    }
  });
});
router.post('/preview-edits', async (req, res) => {
  try {
    const source = validateStageInput(req.body?.rows);
    const otherLots = validateOtherLots(req.body?.otherLots);
    const { rows: properties } = await pool.query(STAGE_IMPORT_PROPERTIES_QUERY);
    res.json(previewVarianceSheet(source, properties, otherLots));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Could not preview edits' });
  }
});

router.get('/logs', async (_req, res) => {
  const { rows } = await pool.query(`SELECT id, file_name AS "fileName", actor_id AS "actorId",
    imported_at AS "importedAt", added, updated, sold FROM public.variance_sheet_import_log
    ORDER BY id DESC LIMIT 30`);
  res.json(rows);
});

router.get('/logs/:id', async (req, res) => {
  if (!/^\d{1,18}$/.test(req.params.id)) return res.sendStatus(404);
  const { rows } = await pool.query('SELECT details FROM public.variance_sheet_import_log WHERE id = $1', [req.params.id]);
  if (!rows.length) return res.sendStatus(404);
  res.json(rows[0].details);
});

router.post('/apply', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE properties IN SHARE ROW EXCLUSIVE MODE');
    await client.query('LOCK TABLE transactions IN SHARE ROW EXCLUSIVE MODE');
    const result = await applyStageImport(client, req.body?.rows, {
      fileName: typeof req.body?.fileName === 'string' ? req.body.fileName.slice(0, 255) : 'Variance Sheet',
      actorId: String(req.user!.id),
    }, req.body?.soldRows ?? []);
    await client.query('COMMIT');
    res.json(result);
  } catch (error) {
    await client.query('ROLLBACK');
    res.status(409).json({ error: error instanceof Error ? error.message : 'Import failed. No changes were saved' });
  } finally { client.release(); }
});
export default router;

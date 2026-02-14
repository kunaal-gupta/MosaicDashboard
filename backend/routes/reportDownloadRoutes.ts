import express from 'express';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { pool } from '../db.js';

const router = express.Router();

router.post('/', requireAuth, async (req, res) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const {
    reportType,
    fileName,
    community,
    propertyCount,
    propertyIds,
    filters,
    metadata
  } = req.body ?? {};

  if (!reportType || !fileName) {
    return res.status(400).json({ error: 'reportType and fileName are required' });
  }

  const normalizedPropertyIds = Array.isArray(propertyIds)
    ? propertyIds.map((value: unknown) => String(value))
    : [];

  const normalizedPropertyCount = Number.isFinite(Number(propertyCount))
    ? Number(propertyCount)
    : normalizedPropertyIds.length;

  const details = {
    filters: filters ?? {},
    metadata: metadata ?? {}
  };

  const result = await pool.query(
    `
    INSERT INTO public.report_download_logs (
      downloaded_by,
      report_type,
      file_name,
      community,
      property_count,
      property_ids,
      details
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
    RETURNING *
    `,
    [
      userId,
      String(reportType),
      String(fileName),
      community ? String(community) : null,
      normalizedPropertyCount,
      normalizedPropertyIds,
      JSON.stringify(details)
    ]
  );

  return res.status(201).json(result.rows[0]);
});

router.get('/', requireAuth, requireSuperAdmin, async (_req, res) => {
  const result = await pool.query(`
    SELECT
      logs.log_id,
      logs.downloaded_at,
      logs.downloaded_by,
      logs.report_type,
      logs.file_name,
      logs.community,
      logs.property_count,
      logs.property_ids,
      logs.details,
      users.full_name AS user_name,
      users.email AS user_email,
      users.access_role AS user_role
    FROM public.report_download_logs logs
    LEFT JOIN public.users users
      ON users.userid = logs.downloaded_by
    ORDER BY logs.downloaded_at DESC
    LIMIT 1000
  `);

  return res.json(result.rows);
});

export default router;

import express from 'express';
import base44SyncRoutes from './base44SyncRoutes.js';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import type { Pool, PoolClient } from 'pg';
import { pool } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { buildInsertQuery, buildUpdateQuery } from '../util/sqlBuilder.js';
import { sendAccessRequestDecisionEmail } from '../services/emailService.js';
import {
  applyBuildbasePreviewRows,
  getBuildbaseSyncSchedule,
  getBuildbaseSyncActivity,
  previewBuildbaseInventory,
  rollbackLatestBuildbaseApply,
  syncBuildbaseInventory,
  updateBuildbaseSyncSchedule
} from '../services/buildbaseSyncService.js';
import { filterNheInventory, NHE_INVENTORY_QUERY } from '../services/nheInventoryService.js';
import { PropertyRepo } from '../repos/propertyRepo.js';
import { saveFloorPlan, deleteFloorPlan } from '../services/floorPlanMutation.js';
import { createBase44PreviewHandler } from '../services/base44Preview.js';

const router = express.Router();
router.use('/base44/sync', base44SyncRoutes);

router.get('/base44/floor-plans', requireAuth, requireSuperAdmin, createBase44PreviewHandler());

const floorPlanPhotoDirectory = path.join(process.cwd(), 'uploads', 'floor-plans');
fs.mkdirSync(floorPlanPhotoDirectory, { recursive: true });

const floorPlanPhotoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, floorPlanPhotoDirectory),
    filename: (_req, file, callback) => {
      const extensionsByMimeType: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/gif': '.gif'
      };
      const extension = extensionsByMimeType[file.mimetype];
      callback(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, callback) => {
    callback(null, ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype));
  }
});

const deleteFloorPlanPhotoFiles = (photos: string[]) => {
  photos.forEach(photo => {
    const filePath = path.join(floorPlanPhotoDirectory, path.basename(photo));
    fs.rm(filePath, { force: true }, () => undefined);
  });
};

const floorPlanPhotoDirectory = path.join(process.cwd(), 'uploads', 'floor-plans');
fs.mkdirSync(floorPlanPhotoDirectory, { recursive: true });

const floorPlanPhotoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, floorPlanPhotoDirectory),
    filename: (_req, file, callback) => {
      const extensionsByMimeType: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/gif': '.gif'
      };
      const extension = extensionsByMimeType[file.mimetype];
      callback(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, callback) => {
    callback(null, ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype));
  }
});

const parseFloorPlanPhotos = (value: unknown): string[] => {
  let photos = value;
  if (typeof photos === 'string') {
    try {
      photos = JSON.parse(photos);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(photos)) return [];
  return [...new Set(photos
    .map(photo => String(photo).trim())
    .filter(photo => /^\/uploads\/floor-plans\/[a-zA-Z0-9._-]+$/.test(photo)))];
};

const deleteFloorPlanPhotoFiles = (photos: string[]) => {
  photos.forEach(photo => {
    const filePath = path.join(floorPlanPhotoDirectory, path.basename(photo));
    fs.rm(filePath, { force: true }, () => undefined);
  });
};



type AdminTable =
  | 'users'
  | 'agencies'
  | 'properties'
  | 'transactions'
  | 'community_schools'
  | 'floor_plans';

const ALLOWED_TABLES: AdminTable[] = [
  'users',
  'agencies',
  'properties',
  'transactions',
  'community_schools',
  'floor_plans'
];

const pkMap: Record<AdminTable, string> = {
  users: 'userid',
  agencies: 'agency_id',
  properties: 'property_id',
  transactions: 'transaction_id',
  community_schools: 'school_id',
  floor_plans: 'floor_plan_id'
};

const getErrorMessage = (err: unknown) =>
  err instanceof Error ? err.message : 'Unknown error';

const getErrorCode = (err: unknown) =>
  typeof err === 'object' && err !== null && 'code' in err
    ? (err as any).code
    : undefined;

const normalizeUploadKey = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const toNullableText = (value: any) => {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim();
  return normalized === '' ? null : normalized;
};

const toNullableNumber = (value: any) => {
  if (value === undefined || value === null || String(value).trim() === '') {
    return null;
  }
  const normalized = Number(value);
  return Number.isNaN(normalized) ? null : normalized;
};

const toNullableBoolean = (value: any) => {
  if (value === undefined || value === null || String(value).trim() === '') {
    return null;
  }
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'y'].includes(normalized)) return true;
  if (['false', '0', 'no', 'n'].includes(normalized)) return false;
  return null;
};

const toNullableTimestamp = (value: any) => {
  if (value === undefined || value === null || String(value).trim() === '') {
    return null;
  }

  const normalizeDate = (date: Date) => {
    const year = date.getUTCFullYear();
    if (Number.isNaN(date.getTime()) || year < 1900 || year > 2100) {
      return null;
    }
    return date.toISOString();
  };

  if (typeof value === 'number' || /^\d+(\.\d+)?$/.test(String(value).trim())) {
    const numericValue = Number(value);
    if (Number.isFinite(numericValue) && numericValue >= 20000 && numericValue <= 100000) {
      const excelEpochUtc = Date.UTC(1899, 11, 30);
      const millis = Math.round(numericValue * 24 * 60 * 60 * 1000);
      return normalizeDate(new Date(excelEpochUtc + millis));
    }
  }

  const date = new Date(String(value));
  return normalizeDate(date);
};

const getNormalizedValue = (row: Record<string, any>, aliases: string[]) => {
  const aliasSet = new Set(aliases.map(normalizeUploadKey));
  for (const [key, value] of Object.entries(row)) {
    if (aliasSet.has(normalizeUploadKey(key))) {
      return value;
    }
  }
  return undefined;
};

const hasUploadValue = (row: Record<string, any>, aliases: string[]) => {
  const value = getNormalizedValue(row, aliases);
  return value !== undefined && value !== null && String(value).trim() !== '';
};



router.post(
  '/inventory-sync/buildbase/preview',
  requireAuth,
  requireSuperAdmin,
  async (_req, res) => {
    try {
      const payload = await previewBuildbaseInventory(_req.user);
      res.json({ success: true, ...payload });
    } catch (err) {
      res.status(500).json({
        error: getErrorMessage(err)
      });
    }
  }
);

router.post(
  '/inventory-sync/buildbase/apply',
  requireAuth,
  requireSuperAdmin,
  async (req, res) => {
    try {
      const payload = await applyBuildbasePreviewRows(req.body?.rows, req.user);
      res.json({ success: true, ...payload });
    } catch (err) {
      res.status(500).json({
        error: getErrorMessage(err)
      });
    }
  }
);
router.post(
  '/inventory-sync/buildbase',
  requireAuth,
  requireSuperAdmin,
  async (_req, res) => {
    try {
      const payload = await syncBuildbaseInventory(_req.user);
      res.json({ success: true, ...payload });
    } catch (err) {
      res.status(500).json({
        error: getErrorMessage(err)
      });
    }
  }
);

router.get(
  '/inventory-sync/buildbase/activity',
  requireAuth,
  requireSuperAdmin,
  async (_req, res) => {
    try {
      const payload = await getBuildbaseSyncActivity();
      res.json({ success: true, ...payload });
    } catch (err) {
      res.status(500).json({ error: getErrorMessage(err) });
    }
  }
);

router.post(
  '/inventory-sync/buildbase/rollback-last',
  requireAuth,
  requireSuperAdmin,
  async (req, res) => {
    try {
      const payload = await rollbackLatestBuildbaseApply(req.user);
        res.json({ success: true, ...(payload as object) });
    } catch (err) {
      res.status(500).json({ error: getErrorMessage(err) });
    }
  }
);

router.get(
  '/inventory-sync/buildbase/schedule',
  requireAuth,
  requireSuperAdmin,
  async (_req, res) => {
    try {
      const payload = await getBuildbaseSyncSchedule();
      res.json({ success: true, schedule: payload });
    } catch (err) {
      res.status(500).json({ error: getErrorMessage(err) });
    }
  }
);

router.put(
  '/inventory-sync/buildbase/schedule',
  requireAuth,
  requireSuperAdmin,
  async (req, res) => {
    try {
      const payload = await updateBuildbaseSyncSchedule(
        {
          enabled:
            typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
          runAtTime:
            typeof req.body?.runAtTime === 'string' ? req.body.runAtTime : undefined,
          timezone:
            typeof req.body?.timezone === 'string' ? req.body.timezone : undefined
        },
        req.user
      );

      res.json({ success: true, schedule: payload });
    } catch (err) {
      res.status(400).json({ error: getErrorMessage(err) });
    }
  }
);


const mapAccessRequest = (row: any) => ({
  id: row.request_id,
  email: row.email,
  fullName: row.full_name,
  phoneNumber: row.phone_number,
  company: row.company,
  professionalRole: row.professional_role,
  location: row.location,
  profilePhoto: row.profile_photo,
  accessRole: row.access_role,
  status: row.status,
  createdAt: row.created_at,
  reviewedAt: row.reviewed_at,
  rejectionReason: row.rejection_reason,
});

const generateNextUserId = async (client: any) => {
  const result = await client.query(`SELECT userid FROM public.users ORDER BY userid DESC LIMIT 1`);
  if (!result.rows.length) return 'U0000001';
  const nextNumber = parseInt(result.rows[0].userid.substring(1), 10) + 1;
  return `U${nextNumber.toString().padStart(7, '0')}`;
};

const toAgencyId = (company: string) =>
  company
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || `agency-${Date.now()}`;

router.get('/access-requests', requireAuth, requireSuperAdmin, async (req, res) => {
  const includeRejected = String(req.query.includeRejected ?? '').toLowerCase() === 'true';
  const statuses = includeRejected ? ['Pending', 'Rejected'] : ['Pending'];

  const { rows } = await pool.query(
    `
    SELECT *
    FROM public.access_requests
    WHERE status = ANY($1::text[])
    ORDER BY
      CASE status WHEN 'Pending' THEN 0 ELSE 1 END,
      created_at DESC;
    `,
    [statuses]
  );

  res.json(rows.map(mapAccessRequest));
});

router.post('/access-requests/:id/approve', requireAuth, requireSuperAdmin, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const requestResult = await client.query(
      `SELECT * FROM public.access_requests WHERE request_id = $1 FOR UPDATE`,
      [req.params.id]
    );
    const request = requestResult.rows[0];
    if (!request) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Access request not found' });
    }
    if (request.status !== 'Pending') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Only pending access requests can be accepted' });
    }

    const existingUser = await client.query(
      `SELECT userid FROM public.users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [request.email]
    );
    if (existingUser.rowCount) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'A user with this email already exists' });
    }

    const agencyId = toAgencyId(request.company);
    await client.query(
      `
      INSERT INTO public.agencies (agency_id, company_name, email, company_phone, status, internal_notes)
      VALUES ($1, $2, $3, $4, 'Live', 'Created from access request')
      ON CONFLICT (agency_id) DO UPDATE
      SET company_name = EXCLUDED.company_name,
          email = COALESCE(public.agencies.email, EXCLUDED.email),
          company_phone = COALESCE(public.agencies.company_phone, EXCLUDED.company_phone),
          updated_at = now();
      `,
      [agencyId, request.company, request.email, request.phone_number]
    );

    const userId = await generateNextUserId(client);
    await client.query(
      `
      INSERT INTO public.users (
        userid, email, full_name, phone_number, company, access_role, professional_role, status,
        job_title, location, license_number, profile_photo, internal_notes
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,'Active',$8,$9,'N/A',$10,'Created from access request')
      `,
      [
        userId,
        request.email,
        request.full_name,
        request.phone_number,
        request.company,
        request.access_role,
        request.professional_role,
        request.professional_role,
        request.location,
        request.profile_photo,
      ]
    );

    await client.query(
      `DELETE FROM public.access_requests WHERE request_id = $1 OR LOWER(email) = LOWER($2)`,
      [req.params.id, request.email]
    );

    await client.query('COMMIT');

    await sendAccessRequestDecisionEmail({ to: request.email, fullName: request.full_name, approved: true }).catch((error) => {
      console.error('Failed to send access approval email', error);
    });

    res.json({ success: true, createdUserId: userId });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: getErrorMessage(err) });
  } finally {
    client.release();
  }
});

router.post('/access-requests/:id/reject', requireAuth, requireSuperAdmin, async (req, res) => {
  const { rows } = await pool.query(
    `
    UPDATE public.access_requests
    SET status = 'Rejected',
        reviewed_by = $2,
        reviewed_at = now(),
        rejection_reason = $3,
        updated_at = now()
    WHERE request_id = $1
      AND status = 'Pending'
    RETURNING *;
    `,
    [req.params.id, req.user!.id, req.body?.reason ?? null]
  );

  if (!rows.length) {
    return res.status(404).json({ error: 'Pending access request not found' });
  }

  await sendAccessRequestDecisionEmail({ to: rows[0].email, fullName: rows[0].full_name, approved: false }).catch((error) => {
    console.error('Failed to send access rejection email', error);
  });

  res.json(mapAccessRequest(rows[0]));
});

const MODEL_SYNC_FIELDS = [
  { propertyColumn: 'beds', defaultColumn: 'beds', label: 'Beds' },
  { propertyColumn: 'baths', defaultColumn: 'baths', label: 'Baths' },
  { propertyColumn: 'size', defaultColumn: 'size', label: 'Size' },
  { propertyColumn: 'flooring', defaultColumn: 'flooring', label: 'Flooring' },
  { propertyColumn: 'condo_fees', defaultColumn: 'condo_fees', label: 'Condo Fees' },
  { propertyColumn: 'garage_type', defaultColumn: 'garage_type', label: 'Garage' },
  { propertyColumn: 'property_class', defaultColumn: 'property_class', label: 'Property Class' },
  { propertyColumn: 'building_type', defaultColumn: 'building_type', label: 'Building Type' },
  { propertyColumn: 'property_style', defaultColumn: 'property_style', label: 'Property Style' },
  { propertyColumn: 'den_level', defaultColumn: 'den_level', label: 'Den Level' },
  { propertyColumn: 'separate_entrance', defaultColumn: 'side_entry', label: 'Side Entry' },
  { propertyColumn: 'landscaped', defaultColumn: 'landscaped', label: 'Landscaped' },
  { propertyColumn: 'zero_lot_line', defaultColumn: 'zero_lot_line', label: 'Zero Lot Line' },
  { propertyColumn: 'basement', defaultColumn: 'basement', label: 'Basement' }
] as const;

const normalizeComparable = (value: any) => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number(value);
  const trimmed = String(value).trim();
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  const lowered = trimmed.toLowerCase();
  if (['true', 'yes', 'y', '1'].includes(lowered)) return true;
  if (['false', 'no', 'n', '0'].includes(lowered)) return false;
  return lowered;
};


const mapModelSyncRow = (row: any) => {
  const differences = MODEL_SYNC_FIELDS
    .filter(({ propertyColumn, defaultColumn }) => {
      const currentValue = normalizeComparable(row[`current_${propertyColumn}`]);
      const defaultValue = normalizeComparable(row[`default_${defaultColumn}`]);
      return defaultValue !== null && currentValue !== defaultValue;
    })
    .map(({ propertyColumn, defaultColumn, label }) => ({
      field: label,
      propertyColumn,
      defaultColumn,
      currentValue: row[`current_${propertyColumn}`],
      defaultValue: row[`default_${defaultColumn}`]
    }));

  return {
    propertyId: row.property_id,
    address: row.address,
    community: row.community,
    model: row.model,
    isOurInventory: row.is_our_inventory,
    differences
  };
};

const getModelDefaultsSyncRows = async (client: Pool | PoolClient = pool) => {
  const { rows } = await client.query(`
    SELECT
      p.property_id,
      p.address,
      p.community,
      p.model,
      p.is_our_inventory,
      p.beds AS current_beds,
      md.beds AS default_beds,
      p.baths AS current_baths,
      md.baths AS default_baths,
      p.size AS current_size,
      md.size AS default_size,
      p.flooring AS current_flooring,
      md.flooring AS default_flooring,
      p.condo_fees AS current_condo_fees,
      md.condo_fees AS default_condo_fees,
      p.garage_type AS current_garage_type,
      md.garage_type AS default_garage_type,
      p.property_class AS current_property_class,
      md.property_class AS default_property_class,
      p.building_type AS current_building_type,
      md.building_type AS default_building_type,
      p.property_style AS current_property_style,
      md.property_style AS default_property_style,
      p.den_level AS current_den_level,
      md.den_level AS default_den_level,
      p.separate_entrance AS current_separate_entrance,
      md.side_entry AS default_side_entry,
      p.landscaped AS current_landscaped,
      md.landscaped AS default_landscaped,
      p.zero_lot_line AS current_zero_lot_line,
      md.zero_lot_line AS default_zero_lot_line,
      p.basement AS current_basement,
      md.basement AS default_basement
    FROM public.properties p
    JOIN public.floor_plans md
      ON LOWER(TRIM(p.model)) = LOWER(TRIM(md.model_type))
    WHERE NULLIF(TRIM(COALESCE(p.model, '')), '') IS NOT NULL
      AND (
        (md.beds IS NOT NULL AND p.beds IS DISTINCT FROM md.beds) OR
        (md.baths IS NOT NULL AND p.baths IS DISTINCT FROM md.baths) OR
        (md.size IS NOT NULL AND p.size IS DISTINCT FROM md.size) OR
        (md.flooring IS NOT NULL AND p.flooring IS DISTINCT FROM md.flooring) OR
        (md.condo_fees IS NOT NULL AND p.condo_fees IS DISTINCT FROM md.condo_fees) OR
        (md.garage_type IS NOT NULL AND p.garage_type IS DISTINCT FROM md.garage_type) OR
        (md.property_class IS NOT NULL AND p.property_class IS DISTINCT FROM md.property_class) OR
        (md.building_type IS NOT NULL AND p.building_type IS DISTINCT FROM md.building_type) OR
        (md.property_style IS NOT NULL AND p.property_style IS DISTINCT FROM md.property_style) OR
        (md.den_level IS NOT NULL AND p.den_level IS DISTINCT FROM md.den_level) OR
        (md.side_entry IS NOT NULL AND p.separate_entrance IS DISTINCT FROM md.side_entry) OR
        (md.landscaped IS NOT NULL AND p.landscaped IS DISTINCT FROM md.landscaped::text) OR
        (md.zero_lot_line IS NOT NULL AND p.zero_lot_line IS DISTINCT FROM md.zero_lot_line) OR
        (md.basement IS NOT NULL AND p.basement IS DISTINCT FROM md.basement)
      )
    ORDER BY p.community ASC, p.model ASC, p.address ASC;
  `);

  return rows.map(mapModelSyncRow);
};

router.post('/floor-plans/sync-preview', requireAuth, requireSuperAdmin, async (_req, res) => {
  try {
    const rows = await getModelDefaultsSyncRows();
    res.json({ success: true, rows, total: rows.length });
  } catch (err) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.post('/floor-plans/sync-apply', requireAuth, requireSuperAdmin, async (_req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const previewRows = await getModelDefaultsSyncRows(client);
    const result = await client.query(`
      UPDATE public.properties p
      SET
        beds = COALESCE(md.beds, p.beds),
        baths = COALESCE(md.baths, p.baths),
        size = COALESCE(md.size, p.size),
        flooring = COALESCE(md.flooring, p.flooring),
        condo_fees = COALESCE(md.condo_fees, p.condo_fees),
        garage_type = COALESCE(md.garage_type, p.garage_type),
        property_class = COALESCE(md.property_class, p.property_class),
        building_type = COALESCE(md.building_type, p.building_type),
        property_style = COALESCE(md.property_style, p.property_style),
        den_level = COALESCE(md.den_level, p.den_level),
        separate_entrance = COALESCE(md.side_entry, p.separate_entrance),
        landscaped = COALESCE(md.landscaped::text, p.landscaped),
        zero_lot_line = COALESCE(md.zero_lot_line, p.zero_lot_line),
        basement = COALESCE(md.basement, p.basement)
      FROM public.floor_plans md
      WHERE LOWER(TRIM(p.model)) = LOWER(TRIM(md.model_type))
        AND NULLIF(TRIM(COALESCE(p.model, '')), '') IS NOT NULL
        AND (
          (md.beds IS NOT NULL AND p.beds IS DISTINCT FROM md.beds) OR
          (md.baths IS NOT NULL AND p.baths IS DISTINCT FROM md.baths) OR
          (md.size IS NOT NULL AND p.size IS DISTINCT FROM md.size) OR
          (md.flooring IS NOT NULL AND p.flooring IS DISTINCT FROM md.flooring) OR
          (md.condo_fees IS NOT NULL AND p.condo_fees IS DISTINCT FROM md.condo_fees) OR
          (md.garage_type IS NOT NULL AND p.garage_type IS DISTINCT FROM md.garage_type) OR
          (md.property_class IS NOT NULL AND p.property_class IS DISTINCT FROM md.property_class) OR
          (md.building_type IS NOT NULL AND p.building_type IS DISTINCT FROM md.building_type) OR
          (md.property_style IS NOT NULL AND p.property_style IS DISTINCT FROM md.property_style) OR
          (md.den_level IS NOT NULL AND p.den_level IS DISTINCT FROM md.den_level) OR
          (md.side_entry IS NOT NULL AND p.separate_entrance IS DISTINCT FROM md.side_entry) OR
          (md.landscaped IS NOT NULL AND p.landscaped IS DISTINCT FROM md.landscaped::text) OR
          (md.zero_lot_line IS NOT NULL AND p.zero_lot_line IS DISTINCT FROM md.zero_lot_line) OR
          (md.basement IS NOT NULL AND p.basement IS DISTINCT FROM md.basement)
        );
    `);
    await client.query('COMMIT');
    res.json({ success: true, updated: result.rowCount ?? 0, rows: previewRows });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: getErrorMessage(err) });
  } finally {
    client.release();
  }
});

router.post(
  '/floor-plans/photos',
  requireAuth,
  requireSuperAdmin,
  floorPlanPhotoUpload.array('photos', 20),
  (req, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (!files.length) {
      return res.status(400).json({ error: 'Select at least one image to upload' });
    }
    res.status(201).json({
      photos: files.map(file => `/uploads/floor-plans/${file.filename}`)
    });
  }
);



router.get('/community-schools', requireAuth, requireSuperAdmin, async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT community, school_type, school_name
       FROM community_schools
       ORDER BY community ASC, school_type ASC, school_name ASC`
    );
    res.json({ success: true, rows });
  } catch (err) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.get('/nhe-api/activity', requireAuth, requireSuperAdmin, async (_req, res) => {
  try {
    const [logsResult, snapshotResult] = await Promise.all([
      pool.query(`
        SELECT
          call_id AS "callId",
          requested_at AS "requestedAt",
          status_code AS "statusCode",
          response_count AS "responseCount",
          duration_ms AS "durationMs",
          caller_ip AS "callerIp",
          user_agent AS "userAgent",
          error_message AS "errorMessage"
        FROM nhe_api_call_logs
        ORDER BY requested_at DESC, call_id DESC
      `),
      pool.query(`
        SELECT
          call_id AS "callId",
          requested_at AS "requestedAt",
          response_count AS "responseCount",
          response_data AS data
        FROM nhe_api_last_response
        WHERE snapshot_id = 1
      `)
    ]);

    res.json({
      success: true,
      logs: logsResult.rows,
      lastResponse: snapshotResult.rows[0] ?? null
    });
  } catch (err) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.post('/nhe-api/preview', requireAuth, requireSuperAdmin, async (_req, res) => {
  try {
    const { rows } = await pool.query(NHE_INVENTORY_QUERY);
    const inventory = filterNheInventory(rows);
    res.json({
      success: true,
      generatedAt: new Date().toISOString(),
      count: inventory.length,
      data: inventory
    });
  } catch (err) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.put('/community-schools/:community', requireAuth, requireSuperAdmin, async (req, res) => {
  const community = String(req.params.community ?? '').trim();
  const jrHighSchools = Array.isArray(req.body?.jrHighSchools) ? req.body.jrHighSchools : [];
  const srHighSchools = Array.isArray(req.body?.srHighSchools) ? req.body.srHighSchools : [];
  if (!community) {
    res.status(400).json({ error: 'Community is required' });
    return;
  }
  const normalizeSchools = (schools: any[]) =>
    [...new Set(schools.map((item) => String(item ?? '').trim()).filter(Boolean))];

  const normalizedJr = normalizeSchools(jrHighSchools);
  const normalizedSr = normalizeSchools(srHighSchools);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`DELETE FROM community_schools WHERE LOWER(TRIM(community)) = LOWER(TRIM($1))`, [community]);
    for (const schoolName of normalizedJr) {
      await client.query(
        `INSERT INTO community_schools (community, school_type, school_name) VALUES ($1, 'jr_high', $2)`,
        [community, schoolName]
      );
    }
    for (const schoolName of normalizedSr) {
      await client.query(
        `INSERT INTO community_schools (community, school_type, school_name) VALUES ($1, 'sr_high', $2)`,
        [community, schoolName]
      );
    }
    await client.query('COMMIT');
    res.json({ success: true, community, jrHighSchools: normalizedJr, srHighSchools: normalizedSr });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: getErrorMessage(err) });
  } finally {
    client.release();
  }
});

/* ---------- READ ALL ---------- */
router.get('/:table', requireAuth, requireSuperAdmin, async (req, res) => {
  const table = req.params.table as AdminTable;

  if (!ALLOWED_TABLES.includes(table)) {
    return res.status(400).json({ error: 'Invalid table' });
  }

  if (table === 'properties') {
    return res.json(await PropertyRepo.getAllWithLastTransaction(true));
  }

  const result = await pool.query(
    `SELECT * FROM public.${table} ORDER BY created_at DESC NULLS LAST`
  );

  res.json(result.rows);
});

router.put('/properties/:id/visibility', requireAuth, requireSuperAdmin, async (req, res) => {
  if (typeof req.body?.hidden !== 'boolean') {
    return res.status(400).json({ error: 'hidden must be a boolean' });
  }

  const { rows } = await pool.query(
    `UPDATE public.properties
     SET is_hidden = $2, visibility_override = $2
     WHERE property_id = $1
     RETURNING property_id, is_hidden`,
    [req.params.id, req.body.hidden]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Listing not found' });
  res.json(rows[0]);
});

/* ---------- INSERT ONE ---------- */
router.post('/:table', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const table = req.params.table as AdminTable;
    if (!ALLOWED_TABLES.includes(table)) {
      return res.status(400).json({ error: 'Invalid table' });
    }
    if (table === 'properties') {
      const community = toNullableText(req.body?.community);
      const blockLot = toNullableText(req.body?.block_lot ?? req.body?.blockLot);
      const legalPlan = toNullableText(req.body?.legal_plan ?? req.body?.legalPlan) ?? '';
      const isOurInventory =
        toNullableBoolean(req.body?.is_our_inventory ?? req.body?.isOurInventory) === true;
      if (!community || !blockLot) {
        return res.status(400).json({ error: 'Community and Block/Lot are required' });
      }
      const duplicate = await pool.query(
        `SELECT 1 FROM properties
         WHERE LOWER(TRIM(community)) = LOWER(TRIM($1))
           AND LOWER(TRIM(block_lot)) = LOWER(TRIM($2))
           AND (($4::boolean IS TRUE AND is_our_inventory IS TRUE)
             OR ($4::boolean IS FALSE AND is_our_inventory IS NOT TRUE))
           AND ($4::boolean IS TRUE
             OR LOWER(TRIM(COALESCE(legal_plan, ''))) = LOWER(TRIM($3)))
         LIMIT 1`,
        [community, blockLot, legalPlan, isOurInventory]
      );
      if (duplicate.rowCount) {
        return res.status(409).json({
          error: isOurInventory
            ? 'An inventory property with this Community and Block/Lot already exists'
            : 'An analytics property with this Community, Block/Lot, and Legal Plan already exists'
        });
      }
    }
    if (table === 'floor_plans') {
      req.body.photo_paths = JSON.stringify(parseFloorPlanPhotos(req.body?.photo_paths));
    }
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
    if (!ALLOWED_TABLES.includes(table)) {
      return res.status(400).json({ error: 'Invalid table' });
    }
const id = Array.isArray(req.params.id)
  ? req.params.id[0]
  : req.params.id;
    if (table === 'properties') {
      const current = await pool.query(
        `SELECT community, block_lot, legal_plan, is_our_inventory FROM properties WHERE property_id = $1`,
        [id]
      );
      const community = toNullableText(req.body?.community ?? current.rows[0]?.community);
      const blockLot = toNullableText(
        req.body?.block_lot ?? req.body?.blockLot ?? current.rows[0]?.block_lot
      );
      const legalPlan = toNullableText(
        req.body?.legal_plan ?? req.body?.legalPlan ?? current.rows[0]?.legal_plan
      ) ?? '';
      const isOurInventory =
        toNullableBoolean(
          req.body?.is_our_inventory ??
          req.body?.isOurInventory ??
          current.rows[0]?.is_our_inventory
        ) === true;
      if (!community || !blockLot) {
        return res.status(400).json({ error: 'Community and Block/Lot are required' });
      }
      const duplicate = await pool.query(
        `SELECT 1 FROM properties
         WHERE property_id <> $1
           AND LOWER(TRIM(community)) = LOWER(TRIM($2))
           AND LOWER(TRIM(block_lot)) = LOWER(TRIM($3))
           AND (($5::boolean IS TRUE AND is_our_inventory IS TRUE)
             OR ($5::boolean IS FALSE AND is_our_inventory IS NOT TRUE))
           AND ($5::boolean IS TRUE
             OR LOWER(TRIM(COALESCE(legal_plan, ''))) = LOWER(TRIM($4)))
         LIMIT 1`,
        [id, community, blockLot, legalPlan, isOurInventory]
      );
      if (duplicate.rowCount) {
        return res.status(409).json({
          error: isOurInventory
            ? 'An inventory property with this Community and Block/Lot already exists'
            : 'An analytics property with this Community, Block/Lot, and Legal Plan already exists'
        });
      }
    }
    let removedFloorPlanPhotos: string[] = [];
    if (table === 'floor_plans') {
      const current = await pool.query(
        'SELECT photo_paths FROM public.floor_plans WHERE floor_plan_id = $1',
        [id]
      );
      const currentPhotos = parseFloorPlanPhotos(current.rows[0]?.photo_paths);
      const nextPhotos = parseFloorPlanPhotos(req.body?.photo_paths);
      removedFloorPlanPhotos = currentPhotos.filter(photo => !nextPhotos.includes(photo));
      req.body.photo_paths = JSON.stringify(nextPhotos);
    }
    const { query, values } = buildUpdateQuery(table, id, req.body);
    const result = await pool.query(query, values);
    deleteFloorPlanPhotoFiles(removedFloorPlanPhotos);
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
  let floorPlanPhotos: string[] = [];
  if (table === 'floor_plans') {
    const current = await pool.query(
      'SELECT photo_paths FROM public.floor_plans WHERE floor_plan_id = $1',
      [id]
    );
    floorPlanPhotos = parseFloorPlanPhotos(current.rows[0]?.photo_paths);
  }
  await pool.query(`DELETE FROM public.${table} WHERE ${pk} = $1`, [id]);
  deleteFloorPlanPhotoFiles(floorPlanPhotos);

  res.json({ success: true });
});

/* ---------- BULK UPLOAD ---------- */
router.post(
  '/property-transactions/bulk',
  requireAuth,
  requireSuperAdmin,
  async (req, res) => {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) {
      return res.status(400).json({ error: 'Upload rows are required' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      await client.query('LOCK TABLE properties IN SHARE ROW EXCLUSIVE MODE');
      await client.query('LOCK TABLE transactions IN SHARE ROW EXCLUSIVE MODE');

      let insertedProperties = 0;
      let updatedProperties = 0;
      let insertedTransactions = 0;
      let refreshedTransactions = 0;
      const uploadSelectedAt =
        toNullableTimestamp(req.body?.uploadedAt) ?? new Date().toISOString();
      const isOurInventoryUpload = toNullableBoolean(req.body?.isOurInventory) === true;

      for (const row of rows) {
        if (
          hasUploadValue(row, ['property_id', 'propertyid', 'id']) ||
          hasUploadValue(row, ['transaction_id', 'transactionid'])
        ) {
          throw new Error(
            'Uploaded rows must not include property_id, transaction_id, or id values. IDs are generated by the system.'
          );
        }

        const community = toNullableText(
          getNormalizedValue(row, ['community'])
        );
        const blockLot = toNullableText(
          getNormalizedValue(row, ['block_lot', 'blocklot'])
        );
        const legalPlan =
          toNullableText(getNormalizedValue(row, ['legal_plan', 'legalplan'])) ?? '';

        if (!community) {
          throw new Error('Each row must include community value');
        }

        if (!blockLot) {
          throw new Error('Each row must include Block/Lot value for matching');
        }

        const existingPropertyResult = await client.query(
          `
            SELECT property_id
            FROM properties
            WHERE LOWER(TRIM(community)) = LOWER(TRIM($1))
              AND LOWER(TRIM(block_lot)) = LOWER(TRIM($2))
              AND LOWER(TRIM(COALESCE(legal_plan, ''))) = LOWER(TRIM($3))
              AND is_our_inventory IS NOT DISTINCT FROM $4
            ORDER BY added_date DESC NULLS LAST
            LIMIT 1;
          `,
          [community, blockLot, legalPlan, isOurInventoryUpload]
        );

        let propertyId = existingPropertyResult.rows[0]?.property_id as
          | string
          | undefined;

        const propertyPayload = {
          property_builder: toNullableText(
            getNormalizedValue(row, ['property_builder', 'propertybuilder'])
          ),
          year_built: toNullableNumber(
            getNormalizedValue(row, ['year_built', 'yearbuilt'])
          ),
          property_class: toNullableText(
            getNormalizedValue(row, ['property_class', 'propertyclass'])
          ),
          building_type: toNullableText(
            getNormalizedValue(row, ['building_type', 'buildingtype'])
          ),
          property_style: toNullableText(
            getNormalizedValue(row, ['property_style', 'propertystyle'])
          ),
          model: toNullableText(getNormalizedValue(row, ['model', 'model_type', 'modeltype'])),
          block_lot: blockLot,
          legal_plan: legalPlan,
          community,
          address: toNullableText(getNormalizedValue(row, ['address'])),
          occupancy: toNullableText(getNormalizedValue(row, ['occupancy'])),
          condo_fees: toNullableNumber(
            getNormalizedValue(row, ['condo_fees', 'condofees'])
          ),
          c_dom: toNullableNumber(getNormalizedValue(row, ['c_dom', 'cdom'])),
          dom: toNullableNumber(getNormalizedValue(row, ['dom'])),
          flooring: toNullableText(getNormalizedValue(row, ['flooring'])),
          interiors: toNullableText(getNormalizedValue(row, ['interiors', 'interior'])),
          appliances_included: toNullableText(
            getNormalizedValue(row, ['appliances_included', 'appliancesincluded'])
          ),
          jr_high_school: toNullableText(
            getNormalizedValue(row, ['jr_high_school', 'jrhighschool'])
          ),
          sr_high_school: toNullableText(
            getNormalizedValue(row, ['sr_high_school', 'srhighschool'])
          ),
          garage_type: toNullableText(
            getNormalizedValue(row, ['garage_type', 'garagetype'])
          ),
          beds: toNullableNumber(getNormalizedValue(row, ['beds'])),
          baths: toNullableNumber(getNormalizedValue(row, ['baths'])),
          size: toNullableNumber(getNormalizedValue(row, ['size'])),
          floors: toNullableNumber(getNormalizedValue(row, ['floors'])),
          basement: toNullableText(getNormalizedValue(row, ['basement'])),
          basement_dev: toNullableText(
            getNormalizedValue(row, ['basement_dev', 'basementdevelopment'])
          ),
          separate_entrance: toNullableBoolean(
            getNormalizedValue(row, ['separate_entrance', 'separateentrance'])
          ),
          possession: toNullableText(getNormalizedValue(row, ['possession'])),
          landscaped: toNullableBoolean(getNormalizedValue(row, ['landscaped'])),
          den_level: toNullableText(getNormalizedValue(row, ['den_level', 'denlevel'])),
          zero_lot_line: toNullableBoolean(
            getNormalizedValue(row, ['zero_lot_line', 'zerolotline'])
          ),
          floor_plan_url: toNullableText(
            getNormalizedValue(row, ['floor_plan_url', 'floorplanurl'])
          ),
          added_date:
            toNullableTimestamp(getNormalizedValue(row, ['added_date', 'addeddate'])) ??
            new Date().toISOString(),
          is_our_inventory: isOurInventoryUpload
        };

        if (propertyId) {
          await client.query(
            `
              UPDATE properties SET
                property_builder = $2,
                year_built = $3,
                property_class = $4,
                building_type = $5,
                property_style = $6,
                model = $7,
                block_lot = $8,
                legal_plan = COALESCE(NULLIF($9, ''), legal_plan),
                community = $10,
                address = $11,
                occupancy = $12,
                condo_fees = $13,
                c_dom = $14,
                dom = $15,
                flooring = $16,
                interiors = $17,
                appliances_included = $18,
                jr_high_school = $19,
                sr_high_school = $20,
                garage_type = $21,
                beds = $22,
                baths = $23,
                size = $24,
                floors = $25,
                basement = $26,
                basement_dev = $27,
                separate_entrance = $28,
                possession = $29,
                landscaped = $30,
                den_level = $31,
                zero_lot_line = $32,
                floor_plan_url = $33,
                added_date = $34,
                is_our_inventory = $35
              WHERE property_id = $1;
            `,
            [
              propertyId,
              propertyPayload.property_builder,
              propertyPayload.year_built,
              propertyPayload.property_class,
              propertyPayload.building_type,
              propertyPayload.property_style,
              propertyPayload.model,
              propertyPayload.block_lot,
              propertyPayload.legal_plan,
              propertyPayload.community,
              propertyPayload.address,
              propertyPayload.occupancy,
              propertyPayload.condo_fees,
              propertyPayload.c_dom,
              propertyPayload.dom,
              propertyPayload.flooring,
              propertyPayload.interiors,
              propertyPayload.appliances_included,
              propertyPayload.jr_high_school,
              propertyPayload.sr_high_school,
              propertyPayload.garage_type,
              propertyPayload.beds,
              propertyPayload.baths,
              propertyPayload.size,
              propertyPayload.floors,
              propertyPayload.basement,
              propertyPayload.basement_dev,
              propertyPayload.separate_entrance,
              propertyPayload.possession,
              propertyPayload.landscaped,
              propertyPayload.den_level,
              propertyPayload.zero_lot_line,
              propertyPayload.floor_plan_url,
              propertyPayload.added_date,
              propertyPayload.is_our_inventory
            ]
          );
          updatedProperties += 1;
        } else {
          const insertedPropertyResult = await client.query(
            `
              INSERT INTO properties (
                property_builder,
                year_built,
                property_class,
                building_type,
                property_style,
                model,
                block_lot,
                legal_plan,
                community,
                address,
                occupancy,
                condo_fees,
                c_dom,
                dom,
                flooring,
                interiors,
                appliances_included,
                jr_high_school,
                sr_high_school,
                garage_type,
                beds,
                baths,
                size,
                floors,
                basement,
                basement_dev,
                separate_entrance,
                possession,
                landscaped,
                den_level,
                zero_lot_line,
                floor_plan_url,
                added_date,
                is_our_inventory
              ) VALUES (
                $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,
                $17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34
              )
              RETURNING property_id;
            `,
            [
              propertyPayload.property_builder,
              propertyPayload.year_built,
              propertyPayload.property_class,
              propertyPayload.building_type,
              propertyPayload.property_style,
              propertyPayload.model,
              propertyPayload.block_lot,
              propertyPayload.legal_plan,
              propertyPayload.community,
              propertyPayload.address,
              propertyPayload.occupancy,
              propertyPayload.condo_fees,
              propertyPayload.c_dom,
              propertyPayload.dom,
              propertyPayload.flooring,
              propertyPayload.interiors,
              propertyPayload.appliances_included,
              propertyPayload.jr_high_school,
              propertyPayload.sr_high_school,
              propertyPayload.garage_type,
              propertyPayload.beds,
              propertyPayload.baths,
              propertyPayload.size,
              propertyPayload.floors,
              propertyPayload.basement,
              propertyPayload.basement_dev,
              propertyPayload.separate_entrance,
              propertyPayload.possession,
              propertyPayload.landscaped,
              propertyPayload.den_level,
              propertyPayload.zero_lot_line,
              propertyPayload.floor_plan_url,
              uploadSelectedAt,
              propertyPayload.is_our_inventory
            ]
          );
            propertyId = insertedPropertyResult.rows[0].property_id as string;
            insertedProperties += 1;
        }

        const transactionValues = [
          propertyId,
          toNullableText(getNormalizedValue(row, ['status'])) ?? 'Active',
          toNullableNumber(getNormalizedValue(row, ['doms', 'dom'])),
          toNullableText(getNormalizedValue(row, ['mls_number', 'mlsnumber'])),
          toNullableText(getNormalizedValue(row, ['mls_source', 'mlssource'])),
          toNullableTimestamp(getNormalizedValue(row, ['sold_date', 'solddate'])),
          toNullableNumber(getNormalizedValue(row, ['list_price', 'listprice'])),
          toNullableNumber(getNormalizedValue(row, ['sold_price', 'soldprice']))
        ];
        const matchingTransaction = await client.query(
          `
            SELECT transaction_id
            FROM transactions
            WHERE property_id = $1
              AND status IS NOT DISTINCT FROM $2
              AND dom IS NOT DISTINCT FROM $3
              AND mls_number IS NOT DISTINCT FROM $4
              AND mls_source IS NOT DISTINCT FROM $5
              AND sold_date IS NOT DISTINCT FROM $6
              AND list_price IS NOT DISTINCT FROM $7
              AND sold_price IS NOT DISTINCT FROM $8
            ORDER BY updated_on DESC, transaction_id DESC
            LIMIT 1
          `,
          transactionValues
        );

        if (matchingTransaction.rows[0]) {
          await client.query(
            `UPDATE transactions SET updated_on = NOW() WHERE transaction_id = $1`,
            [matchingTransaction.rows[0].transaction_id]
          );
          refreshedTransactions += 1;
        } else {
          await client.query(
            `
              INSERT INTO transactions (
                property_id, status, dom, mls_number, mls_source,
                sold_date, list_price, sold_price, updated_on
              ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW());
            `,
            transactionValues
          );
          insertedTransactions += 1;
        }
      }

      await client.query('COMMIT');
      res.json({
        success: true,
        totalRows: rows.length,
        insertedProperties,
        updatedProperties,
        insertedTransactions,
        refreshedTransactions
      });
    } catch (err) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: getErrorMessage(err) });
    } finally {
      client.release();
    }
  }
);


router.get('/community-schools', requireAuth, requireSuperAdmin, async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT community, school_type, school_name
       FROM community_schools
       ORDER BY community ASC, school_type ASC, school_name ASC`
    );
    res.json({ success: true, rows });
  } catch (err) {
    res.status(500).json({ error: getErrorMessage(err) });
  }
});

router.put('/community-schools/:community', requireAuth, requireSuperAdmin, async (req, res) => {
  const community = String(req.params.community ?? '').trim();
  const jrHighSchools = Array.isArray(req.body?.jrHighSchools) ? req.body.jrHighSchools : [];
  const srHighSchools = Array.isArray(req.body?.srHighSchools) ? req.body.srHighSchools : [];
  if (!community) {
    res.status(400).json({ error: 'Community is required' });
    return;
  }
  const normalizeSchools = (schools: any[]) =>
    [...new Set(schools.map((item) => String(item ?? '').trim()).filter(Boolean))];

  const normalizedJr = normalizeSchools(jrHighSchools);
  const normalizedSr = normalizeSchools(srHighSchools);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`DELETE FROM community_schools WHERE LOWER(TRIM(community)) = LOWER(TRIM($1))`, [community]);
    for (const schoolName of normalizedJr) {
      await client.query(
        `INSERT INTO community_schools (community, school_type, school_name) VALUES ($1, 'jr_high', $2)`,
        [community, schoolName]
      );
    }
    for (const schoolName of normalizedSr) {
      await client.query(
        `INSERT INTO community_schools (community, school_type, school_name) VALUES ($1, 'sr_high', $2)`,
        [community, schoolName]
      );
    }
    await client.query('COMMIT');
    res.json({ success: true, community, jrHighSchools: normalizedJr, srHighSchools: normalizedSr });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: getErrorMessage(err) });
  } finally {
    client.release();
  }
});

export default router;

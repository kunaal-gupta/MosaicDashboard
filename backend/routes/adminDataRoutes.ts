import express from 'express';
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

const router = express.Router();

type AdminTable =
  | 'users'
  | 'agencies'
  | 'properties'
  | 'transactions'
  | 'community_schools';

const ALLOWED_TABLES: AdminTable[] = [
  'users',
  'agencies',
  'properties',
  'transactions',
  'community_schools'
];

const pkMap: Record<AdminTable, string> = {
  users: 'userid',
  agencies: 'agency_id',
  properties: 'property_id',
  transactions: 'transaction_id',
  community_schools: 'school_id'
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
    await client.query(
      `DELETE FROM community_schools
       WHERE LOWER(REGEXP_REPLACE(TRIM(community), '[^a-z0-9]+', '', 'g'))
           = LOWER(REGEXP_REPLACE(TRIM($1), '[^a-z0-9]+', '', 'g'))`,
      [community]
    );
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

  const result = await pool.query(
    `SELECT * FROM public.${table} ORDER BY created_at DESC NULLS LAST`
  );

  res.json(result.rows);
});

/* ---------- INSERT ONE ---------- */
router.post('/:table', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const table = req.params.table as AdminTable;
    if (!ALLOWED_TABLES.includes(table)) {
      return res.status(400).json({ error: 'Invalid table' });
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
      const uploadSelectedAt =
        toNullableTimestamp(req.body?.uploadedAt) ?? new Date().toISOString();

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

        if (!blockLot && !legalPlan) {
          throw new Error(
            'Each row must include Block/Lot or Legal Plan value for matching'
          );
        }

        const existingPropertyResult = await client.query(
          `
            SELECT property_id
            FROM properties
            WHERE LOWER(TRIM(community)) = LOWER(TRIM($1))
              AND LOWER(TRIM(COALESCE(block_lot, ''))) = LOWER(TRIM($2))
              AND LOWER(TRIM(legal_plan)) = LOWER(TRIM($3))
            LIMIT 1;
          `,
          [
            community,
            blockLot ?? '',
            legalPlan
          ]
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
          is_our_inventory: toNullableBoolean(
            getNormalizedValue(row, ['is_our_inventory', 'isourinventory'])
          )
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
                block_lot = $7,
                legal_plan = $8,
                community = $9,
                address = $10,
                occupancy = $11,
                condo_fees = $12,
                c_dom = $13,
                dom = $14,
                flooring = $15,
                appliances_included = $16,
                jr_high_school = $17,
                sr_high_school = $18,
                garage_type = $19,
                beds = $20,
                baths = $21,
                size = $22,
                floors = $23,
                basement = $24,
                basement_dev = $25,
                separate_entrance = $26,
                possession = $27,
                landscaped = $28,
                den_level = $29,
                zero_lot_line = $30,
                floor_plan_url = $31,
                added_date = $32,
                is_our_inventory = $33
              WHERE property_id = $1;
            `,
            [
              propertyId,
              propertyPayload.property_builder,
              propertyPayload.year_built,
              propertyPayload.property_class,
              propertyPayload.building_type,
              propertyPayload.property_style,
              propertyPayload.block_lot,
              propertyPayload.legal_plan,
              propertyPayload.community,
              propertyPayload.address,
              propertyPayload.occupancy,
              propertyPayload.condo_fees,
              propertyPayload.c_dom,
              propertyPayload.dom,
              propertyPayload.flooring,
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
                block_lot,
                legal_plan,
                community,
                address,
                occupancy,
                condo_fees,
                c_dom,
                dom,
                flooring,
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
                $17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32
              )
              RETURNING property_id;
            `,
            [
              propertyPayload.property_builder,
              propertyPayload.year_built,
              propertyPayload.property_class,
              propertyPayload.building_type,
              propertyPayload.property_style,
              propertyPayload.block_lot,
              propertyPayload.legal_plan,
              propertyPayload.community,
              propertyPayload.address,
              propertyPayload.occupancy,
              propertyPayload.condo_fees,
              propertyPayload.c_dom,
              propertyPayload.dom,
              propertyPayload.flooring,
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
          propertyId = insertedPropertyResult.rows[0].property_id;
          insertedProperties += 1;
        }

        await client.query(
          `
            INSERT INTO transactions (
              property_id,
              status,
              dom,
              mls_number,
              mls_source,
              sold_date,
              list_price,
              sold_price,
              updated_on
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW());
          `,
          [
            propertyId,
            toNullableText(getNormalizedValue(row, ['status'])) ?? 'Active',
            toNullableNumber(getNormalizedValue(row, ['doms', 'dom'])),
            toNullableText(getNormalizedValue(row, ['mls_number', 'mlsnumber'])),
            toNullableText(getNormalizedValue(row, ['mls_source', 'mlssource'])),
            toNullableTimestamp(getNormalizedValue(row, ['sold_date', 'solddate'])),
            toNullableNumber(getNormalizedValue(row, ['list_price', 'listprice'])),
            toNullableNumber(getNormalizedValue(row, ['sold_price', 'soldprice']))
          ]
        );

        insertedTransactions += 1;
      }

      await client.query('COMMIT');
      res.json({
        success: true,
        totalRows: rows.length,
        insertedProperties,
        updatedProperties,
        insertedTransactions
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

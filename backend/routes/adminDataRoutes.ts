import express from 'express';
import { pool } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { buildInsertQuery, buildUpdateQuery } from '../util/sqlBuilder.js';

const router = express.Router();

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

  const parseFromDate = (date: Date) => {
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    const year = date.getUTCFullYear();
    if (year < 1900 || year > 2100) {
      return null;
    }
    return date.toISOString();
  };

  if (typeof value === 'number' && Number.isFinite(value)) {
    const excelEpoch = Date.UTC(1899, 11, 30);
    const excelDate = new Date(excelEpoch + value * 24 * 60 * 60 * 1000);
    return parseFromDate(excelDate);
  }

  const normalized = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return parseFromDate(new Date(`${normalized}T00:00:00.000Z`));
  }

  if (/^\d{4}-\d{2}-\d{2}[ T]/.test(normalized)) {
    return parseFromDate(new Date(normalized.replace(' ', 'T')));
  }

  return parseFromDate(new Date(normalized));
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

const getNextPrefixedId = (prefix: 'P' | 'T', currentMaxId: string | null) => {
  if (!currentMaxId) {
    return `${prefix}0000001`;
  }
  const numeric = Number(currentMaxId.replace(/\D/g, ''));
  const nextNumeric = Number.isNaN(numeric) ? 1 : numeric + 1;
  return `${prefix}${String(nextNumeric).padStart(7, '0')}`;
};

const getRowFingerprint = (row: Record<string, any>) => {
  const normalized = (aliases: string[]) =>
    toNullableText(getNormalizedValue(row, aliases))?.toLowerCase() ?? '';

  return [
    normalized(['community']),
    normalized(['block_lot', 'blocklot']),
    normalized(['status']),
    String(toNullableNumber(getNormalizedValue(row, ['doms', 'dom'])) ?? ''),
    normalized(['mls_number', 'mlsnumber']),
    normalized(['mls_source', 'mlssource']),
    String(toNullableNumber(getNormalizedValue(row, ['list_price', 'listprice'])) ?? ''),
    String(toNullableNumber(getNormalizedValue(row, ['sold_price', 'soldprice'])) ?? ''),
    toNullableTimestamp(getNormalizedValue(row, ['sold_date', 'solddate'])) ?? '',
    toNullableTimestamp(getNormalizedValue(row, ['updated_on', 'updatedon'])) ?? ''
  ].join('|');
};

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

      const propertyMaxIdResult = await client.query(
        `SELECT MAX(property_id) AS max_id FROM properties;`
      );
      const transactionMaxIdResult = await client.query(
        `SELECT MAX(transaction_id) AS max_id FROM transactions;`
      );

      let currentPropertyMaxId = propertyMaxIdResult.rows[0]?.max_id ?? null;
      let currentTransactionMaxId = transactionMaxIdResult.rows[0]?.max_id ?? null;

      let insertedProperties = 0;
      let updatedProperties = 0;
      let insertedTransactions = 0;
      let skippedDuplicateRows = 0;
      const duplicateRowNumbers: number[] = [];
      const seenFingerprints = new Set<string>();

      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        const fingerprint = getRowFingerprint(row);
        if (seenFingerprints.has(fingerprint)) {
          skippedDuplicateRows += 1;
          duplicateRowNumbers.push(index + 2);
          continue;
        }
        seenFingerprints.add(fingerprint);

        const community = toNullableText(
          getNormalizedValue(row, ['community'])
        );
        const blockLot = toNullableText(
          getNormalizedValue(row, ['block_lot', 'blocklot'])
        );

        if (!community || !blockLot) {
          throw new Error(
            'Each row must include both community and block_lot values'
          );
        }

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
          community,
          address: toNullableText(getNormalizedValue(row, ['address'])),
          occupancy: toNullableText(getNormalizedValue(row, ['occupancy'])),
          condo_fees: toNullableNumber(
            getNormalizedValue(row, ['condo_fees', 'condofees'])
          ),
          c_dom: toNullableNumber(getNormalizedValue(row, ['c_dom', 'cdom'])),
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
          added_date: toNullableTimestamp(
            getNormalizedValue(row, ['added_date', 'addeddate'])
          ),
          is_our_inventory: toNullableBoolean(
            getNormalizedValue(row, ['is_our_inventory', 'isourinventory'])
          )
        };

        const propertyRecordId = getNextPrefixedId('P', currentPropertyMaxId);
        currentPropertyMaxId = propertyRecordId;
        await client.query(
          `
            INSERT INTO properties (
              property_id,
              property_builder,
              year_built,
              property_class,
              building_type,
              property_style,
              block_lot,
              community,
              address,
              occupancy,
              condo_fees,
              c_dom,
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
              $17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31
            )
            ON CONFLICT (community, block_lot)
            DO UPDATE SET
              property_builder = COALESCE(EXCLUDED.property_builder, properties.property_builder),
              year_built = COALESCE(EXCLUDED.year_built, properties.year_built),
              property_class = COALESCE(EXCLUDED.property_class, properties.property_class),
              building_type = COALESCE(EXCLUDED.building_type, properties.building_type),
              property_style = COALESCE(EXCLUDED.property_style, properties.property_style),
              address = COALESCE(EXCLUDED.address, properties.address),
              occupancy = COALESCE(EXCLUDED.occupancy, properties.occupancy),
              condo_fees = COALESCE(EXCLUDED.condo_fees, properties.condo_fees),
              c_dom = COALESCE(EXCLUDED.c_dom, properties.c_dom),
              flooring = COALESCE(EXCLUDED.flooring, properties.flooring),
              appliances_included = COALESCE(EXCLUDED.appliances_included, properties.appliances_included),
              jr_high_school = COALESCE(EXCLUDED.jr_high_school, properties.jr_high_school),
              sr_high_school = COALESCE(EXCLUDED.sr_high_school, properties.sr_high_school),
              garage_type = COALESCE(EXCLUDED.garage_type, properties.garage_type),
              beds = COALESCE(EXCLUDED.beds, properties.beds),
              baths = COALESCE(EXCLUDED.baths, properties.baths),
              size = COALESCE(EXCLUDED.size, properties.size),
              floors = COALESCE(EXCLUDED.floors, properties.floors),
              basement = COALESCE(EXCLUDED.basement, properties.basement),
              basement_dev = COALESCE(EXCLUDED.basement_dev, properties.basement_dev),
              separate_entrance = COALESCE(EXCLUDED.separate_entrance, properties.separate_entrance),
              possession = COALESCE(EXCLUDED.possession, properties.possession),
              landscaped = COALESCE(EXCLUDED.landscaped, properties.landscaped),
              den_level = COALESCE(EXCLUDED.den_level, properties.den_level),
              zero_lot_line = COALESCE(EXCLUDED.zero_lot_line, properties.zero_lot_line),
              floor_plan_url = COALESCE(EXCLUDED.floor_plan_url, properties.floor_plan_url),
              added_date = COALESCE(EXCLUDED.added_date, properties.added_date),
              is_our_inventory = COALESCE(EXCLUDED.is_our_inventory, properties.is_our_inventory)
            RETURNING property_id, (xmax = 0) AS inserted;
          `,
          [
            propertyRecordId,
            propertyPayload.property_builder,
            propertyPayload.year_built,
            propertyPayload.property_class,
            propertyPayload.building_type,
            propertyPayload.property_style,
            propertyPayload.block_lot,
            propertyPayload.community,
            propertyPayload.address,
            propertyPayload.occupancy,
            propertyPayload.condo_fees,
            propertyPayload.c_dom,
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

        const propertyId = propertyUpsertResult.rows[0]?.property_id as string;
        const didInsertProperty = Boolean(propertyUpsertResult.rows[0]?.inserted);
        if (didInsertProperty) {
          insertedProperties += 1;
          currentPropertyMaxId = nextPropertyId;
        } else {
          updatedProperties += 1;
        }

        const transactionId = getNextPrefixedId('T', currentTransactionMaxId);
        currentTransactionMaxId = transactionId;
        await client.query(
          `
            INSERT INTO transactions (
              transaction_id,
              property_id,
              status,
              dom,
              mls_number,
              mls_source,
              sold_date,
              list_price,
              sold_price,
              updated_on
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,COALESCE($10::timestamptz, NOW()));
          `,
          [
            transactionId,
            propertyRecordId,
            toNullableText(getNormalizedValue(row, ['status'])) ?? 'Active',
            toNullableNumber(getNormalizedValue(row, ['doms', 'dom'])),
            toNullableText(getNormalizedValue(row, ['mls_number', 'mlsnumber'])),
            toNullableText(getNormalizedValue(row, ['mls_source', 'mlssource'])),
            toNullableTimestamp(getNormalizedValue(row, ['sold_date', 'solddate'])),
            toNullableNumber(getNormalizedValue(row, ['list_price', 'listprice'])),
            toNullableNumber(getNormalizedValue(row, ['sold_price', 'soldprice'])),
            toNullableTimestamp(getNormalizedValue(row, ['updated_on', 'updatedon']))
          ]
        );

        await client.query(
          `UPDATE transactions SET updated_on = NOW() WHERE transaction_id = $1;`,
          [transactionId]
        );
        insertedTransactions += 1;
      }

      await client.query('COMMIT');
      res.json({
        success: true,
        totalRows: rows.length,
        insertedProperties,
        updatedProperties,
        insertedTransactions,
        skippedDuplicateRows,
        duplicateRowNumbers
      });
    } catch (err) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: getErrorMessage(err) });
    } finally {
      client.release();
    }
  }
);

export default router;

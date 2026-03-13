import { pool } from '../db.js';
import { resolveCommunityName } from './communityMatcher.js';

type BuildbaseListing = Record<string, any>;
type BuildbaseGroup = {
  title?: string;
  subtitle?: string;
  listings?: BuildbaseListing[];
};

type BuildbaseCommunity = {
  communityName?: string;
  subAreaWithSubAreaImages?: {
    subAreaDetails?: {
      name?: string;
    };
  };
  quickPossessionLists?: BuildbaseGroup[];
};

type BuildbasePayload = {
  communityListings?: BuildbaseCommunity[];
};

type Actor = {
  id?: string;
  email?: string;
  role?: string;
};

type BuildbaseSchedule = {
  enabled: boolean;
  runAtTime: string;
  timezone: string;
  lastRunAt: string | null;
  lastStatus: string | null;
  lastError: string | null;
  updatedAt: string | null;
  updatedByUserId: string | null;
  updatedByEmail: string | null;
};

type NormalizedPreviewRow = {
  rowId: string;
  sourceStatus: string | null;
  sourceCommunity: string;
  existingPropertyId: string | null;
  existingLastStatus: string | null;
  existingTransaction: {
    status: string | null;
    list_price: number | null;
    sold_price: number | null;
    sold_date: string | null;
  } | null;
  wouldUpdate: boolean;
  property: {
    property_builder: string;
    property_class: string | null;
    building_type: string | null;
    block_lot: string;
    legal_plan: string;
    community: string;
    address: string;
    garage_type: string | null;
    beds: number | null;
    baths: number | null;
    size: number | null;
    possession: string | null;
    property_style: string | null;
    model: string | null;
    zero_lot_line: boolean;
    is_our_inventory: boolean;
  };
  transaction: {
    status: 'Active' | 'Pending' | 'Sold' | 'Expired';
    list_price: number | null;
    sold_price: null;
    sold_date: string | null;
    mls_source: 'Buildbase API';
  };
};

type RowAction = {
  propertyId: string;
  operation: 'insert' | 'update';
  previousProperty: Record<string, any> | null;
  previousTransaction: Record<string, any> | null;
  createdTransactionId: string;
};

const statusMap: Record<string, 'Active' | 'Pending' | 'Sold' | 'Expired'> = {
  available: 'Active',
  sold: 'Sold',
  conditional: 'Pending'
};

const toNumber = (value: any): number | null => {
  if (value === null || value === undefined || value === '') return null;

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  const normalized = String(value)
    .trim()
    .replace(/[$,%\s]/g, '')
    .replace(/,/g, '');
  if (!normalized) return null;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};

const toTitleCase = (value: string): string =>
  value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
    .join(' ');

const normalizeModel = (value: any): { model: string | null; zeroLotLine: boolean } => {
  if (typeof value !== 'string') return { model: null, zeroLotLine: false };
  const [model] = value.split('-');
  const normalized = model?.trim() ?? '';
  if (!normalized) return { model: null, zeroLotLine: false };

  const hasZeroLotLine = /z\s*ll/i.test(normalized);
  const cleaned = normalized
    .replace(/z\s*ll/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    model: cleaned || null,
    zeroLotLine: hasZeroLotLine
  };
};

const normalizeStatus = (value: any): 'Active' | 'Pending' | 'Sold' | 'Expired' => {
  const key = String(value ?? '').trim().toLowerCase();
  return statusMap[key] ?? 'Active';
};

const shouldExcludeBuildbaseListing = (listing: BuildbaseListing): boolean => {
  const sourceStatus = String(
    listing?.saleStatus ?? listing?.lotSaleStatus ?? listing?.jobStatus ?? ''
  )
    .trim()
    .toLowerCase();

  return sourceStatus === 'closed';
};

const normalizeBuildingType = (value: any): string | null => {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (!normalized) return null;

  if (normalized === 'townhome') return 'Townhouse';
  if (normalized === 'bungalow') return 'Bunglow';
  if (normalized === 'single family') return 'Detached Single Family';
  if (normalized === 'duplex') return 'Half Duplex';

  return toTitleCase(normalized);
};

const normalizePropertyClass = (listing: BuildbaseListing): string | null => {
  const legalCondoUnitNo = String(listing?.legalCondoUnitNo ?? '').trim();
  if (legalCondoUnitNo) return 'Condo';

  const houseType = String(listing?.houseType ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (houseType === 'single family') return 'Single Family';

  return null;
};

const normalizeGarageType = (listing: BuildbaseListing): string | null => {
  const source =
    (typeof listing?.lU_GarageType_GarageType === 'string' && listing.lU_GarageType_GarageType) ||
    (typeof listing?.parking === 'string' && listing.parking) ||
    '';
  const normalized = source.trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (!normalized) return null;

  if (normalized.includes('surface')) return 'No Garage - Surface';
  if (normalized.includes('parking pad')) return 'No Garage - Parking Pad';

  if (normalized.includes('double') && normalized.includes('attached')) return 'Double Garage Attached';
  if (normalized.includes('double') && normalized.includes('detached')) return 'Double Garage Detached';
  if (normalized.includes('single') && normalized.includes('attached')) return 'Single Garage Attached';
  if (normalized.includes('single') && normalized.includes('detached')) return 'Single Garage Detached';
  if (normalized.includes('triple') && normalized.includes('attached')) return 'Triple Garage Attached';
  if (normalized.includes('triple') && normalized.includes('detached')) return 'Triple Garage Detached';

  return toTitleCase(normalized);
};

const getPossessionLabel = (group: BuildbaseGroup): string | null => {
  const title = String(group?.title ?? '').trim();
  const subtitle = String(group?.subtitle ?? '').trim();
  if (!title && !subtitle) return null;
  if (!subtitle) return title;
  if (!title) return subtitle;
  return `${title} - ${subtitle}`;
};

const getBlockLot = (listing: BuildbaseListing): string | null => {
  const unitNo = String(listing?.unitNo ?? '').trim();
  if (unitNo) return unitNo;

  const block = String(listing?.block ?? '').trim();
  const lot = String(listing?.lot ?? '').trim();
  if (block && lot) return `${block}-${lot}`;
  return null;
};

const normalizeBaths = (listing: BuildbaseListing): number | null => {
  const bathroom = toNumber(listing?.bathroom) ?? 0;
  const halfBathroom = toNumber(listing?.halfBathroom) ?? 0;
  const total = bathroom + halfBathroom * 0.5;
  return total > 0 ? total : null;
};

const buildbaseUrl = () => {
  const appKey = process.env.BUILDBASE_APP_KEY;
  const clientId = process.env.BUILDBASE_CLIENT_ID;
  const regionId = process.env.BUILDBASE_REGION_ID;

  if (!appKey || !clientId || !regionId) {
    throw new Error('Missing BuildBase credentials. Please set BUILDBASE_APP_KEY, BUILDBASE_CLIENT_ID, and BUILDBASE_REGION_ID.');
  }

  const url = new URL('https://publicapi.mint.devbuildbase.com/api/Unit/GetPaperLeafQuickPossessionList');
  url.searchParams.set('appKey', appKey);
  url.searchParams.set('clientId', clientId);
  url.searchParams.set('regionId', regionId);
  return url.toString();
};

const fetchBuildbasePayload = async (): Promise<BuildbasePayload> => {
  const response = await fetch(buildbaseUrl());
  if (!response.ok) {
    const payload = await response.text();
    throw new Error(`BuildBase sync failed (${response.status}): ${payload.slice(0, 500)}`);
  }

  return (await response.json()) as BuildbasePayload;
};

const logBuildbaseEvent = async (
  eventType: string,
  eventStatus: 'Completed' | 'Failed',
  actor: Actor,
  details: Record<string, any>
) => {
  await pool.query(
    `
      INSERT INTO buildbase_sync_events (event_type, event_status, user_id, user_email, user_role, details)
      VALUES ($1, $2, $3, $4, $5, $6)
    `,
    [eventType, eventStatus, actor?.id ?? null, actor?.email ?? null, actor?.role ?? null, details]
  );
};

const normalizeBuildbaseRows = async (body: BuildbasePayload): Promise<NormalizedPreviewRow[]> => {
  const communityListings = Array.isArray(body?.communityListings) ? body.communityListings : [];
  const rows: NormalizedPreviewRow[] = [];

  for (const communityItem of communityListings) {
    const rawCommunityName =
      communityItem?.subAreaWithSubAreaImages?.subAreaDetails?.name ||
      communityItem?.communityName ||
      'Unknown Community';
    const communityName = resolveCommunityName(rawCommunityName);
    const groups = Array.isArray(communityItem?.quickPossessionLists)
      ? communityItem.quickPossessionLists
      : [];

    for (const group of groups) {
      const possessionLabel = getPossessionLabel(group);
      const listings = Array.isArray(group?.listings) ? group.listings : [];

      for (const listing of listings) {
        if (shouldExcludeBuildbaseListing(listing)) {
          continue;
        }

        const blockLot = getBlockLot(listing);
        const address = String(listing?.address ?? '').trim();
        if (!blockLot || !address) continue;

        const modelInfo = normalizeModel(listing?.model);
        const status = normalizeStatus(
          listing?.saleStatus || listing?.lotSaleStatus || listing?.jobStatus
        );
        const listPrice = toNumber(listing?.listPrice ?? listing?.price);
        const soldDateRaw = listing?.actualDateClosed ?? listing?.lastConditionRemovalDate;
        const soldDate = status === 'Sold' && soldDateRaw ? new Date(soldDateRaw) : null;
        const normalizedSoldDate = soldDate && !Number.isNaN(soldDate.getTime()) ? soldDate.toISOString() : null;

        rows.push({
          rowId: String(listing?.unitId ?? listing?.externalID ?? `${communityName}-${blockLot}`),
          sourceStatus: String(listing?.saleStatus ?? listing?.lotSaleStatus ?? listing?.jobStatus ?? '').trim() || null,
          sourceCommunity: String(rawCommunityName),
          existingPropertyId: null,
          existingLastStatus: null,
          existingTransaction: null,
          wouldUpdate: false,
          property: {
            property_builder: 'Rohit Homes',
            property_class: normalizePropertyClass(listing),
            building_type: normalizeBuildingType(listing?.houseType),
            block_lot: blockLot,
            legal_plan: '',
            community: communityName,
            address,
            garage_type: normalizeGarageType(listing),
            beds: toNumber(listing?.bedroom),
            baths: normalizeBaths(listing),
            size: toNumber(listing?.area),
            possession: possessionLabel,
            property_style: null,
            model: modelInfo.model,
            zero_lot_line: modelInfo.zeroLotLine,
            is_our_inventory: true
          },
          transaction: {
            status,
            list_price: listPrice,
            sold_price: null,
            sold_date: normalizedSoldDate,
            mls_source: 'Buildbase API'
          }
        });
      }
    }
  }

  const keys = rows.map((row) => [row.property.community, row.property.block_lot, row.property.legal_plan]);
  if (!keys.length) return rows;

  const { rows: existingRows } = await pool.query(
    `
      SELECT p.property_id, p.community, p.block_lot, p.legal_plan, t.status AS last_status, t.list_price, t.sold_price, t.sold_date
      FROM properties p
      LEFT JOIN LATERAL (
        SELECT status, list_price, sold_price, sold_date
        FROM transactions
        WHERE property_id = p.property_id
        ORDER BY updated_on DESC
        LIMIT 1
      ) t ON true
      WHERE (p.community, p.block_lot, p.legal_plan) IN (
        SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[])
      )
    `,
    [keys.map((k) => k[0]), keys.map((k) => k[1]), keys.map((k) => k[2])]
  );

  const existingMap = new Map(
    existingRows.map((row: any) => [`${row.community}__${row.block_lot}__${row.legal_plan ?? ''}`, row])
  );

  for (const row of rows) {
    const existing = existingMap.get(
      `${row.property.community}__${row.property.block_lot}__${row.property.legal_plan ?? ''}`
    );
    if (!existing) continue;
    row.existingPropertyId = existing.property_id;
    row.existingLastStatus = existing.last_status ?? null;
    row.existingTransaction = {
      status: existing.last_status ?? null,
      list_price: existing.list_price ?? null,
      sold_price: existing.sold_price ?? null,
      sold_date: existing.sold_date ? new Date(existing.sold_date).toISOString() : null
    };
    row.wouldUpdate = true;
  }

  return rows;
};

export const previewBuildbaseInventory = async (actor?: Actor) => {
  try {
    const rawPayload = await fetchBuildbasePayload();
    const rows = await normalizeBuildbaseRows(rawPayload);

    const metrics = {
      totalFetched: rows.length,
      newProperties: rows.filter((row) => !row.wouldUpdate).length,
      updates: rows.filter((row) => row.wouldUpdate).length,
      byStatus: rows.reduce<Record<string, number>>((acc, row) => {
        acc[row.transaction.status] = (acc[row.transaction.status] ?? 0) + 1;
        return acc;
      }, {})
    };

    await logBuildbaseEvent('Preview', 'Completed', actor ?? {}, { metrics });

    return {
      fetchedAt: new Date().toISOString(),
      metrics,
      rows
    };
  } catch (error) {
    await logBuildbaseEvent('Preview', 'Failed', actor ?? {}, {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    throw error;
  }
};

const fetchPreviousSnapshot = async (
  client: any,
  community: string,
  blockLot: string,
  legalPlan: string
) => {
  const result = await client.query(
    `
      SELECT p.*,
        (
          SELECT row_to_json(t.*)
          FROM (
            SELECT transaction_id, property_id, status, dom, mls_number, mls_source, list_price, sold_price, sold_date, updated_on
            FROM transactions
            WHERE property_id = p.property_id
            ORDER BY updated_on DESC
            LIMIT 1
          ) t
        ) AS latest_transaction
      FROM properties p
      WHERE p.community = $1 AND p.block_lot = $2 AND p.legal_plan = $3
      LIMIT 1
    `,
    [community, blockLot, legalPlan]
  );

  return result.rows[0] ?? null;
};

const upsertFromPreviewRow = async (client: any, row: NormalizedPreviewRow) => {
  const propertyPayload = row.property;
  const transactionPayload = row.transaction;

  const previous = await fetchPreviousSnapshot(
    client,
    propertyPayload.community,
    propertyPayload.block_lot,
    propertyPayload.legal_plan
  );

  const upsertResult = await client.query(
    `
      INSERT INTO properties (
        property_builder,
        property_class,
        building_type,
        block_lot,
        legal_plan,
        community,
        address,
        garage_type,
        beds,
        baths,
        size,
        possession,
        property_style,
        model,
        zero_lot_line,
        is_our_inventory
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
      ON CONFLICT (community, block_lot, legal_plan)
      DO UPDATE SET
        property_builder = EXCLUDED.property_builder,
        property_class = EXCLUDED.property_class,
        building_type = EXCLUDED.building_type,
        address = EXCLUDED.address,
        garage_type = EXCLUDED.garage_type,
        beds = EXCLUDED.beds,
        baths = EXCLUDED.baths,
        size = EXCLUDED.size,
        possession = EXCLUDED.possession,
        property_style = EXCLUDED.property_style,
        model = EXCLUDED.model,
        zero_lot_line = EXCLUDED.zero_lot_line,
        is_our_inventory = EXCLUDED.is_our_inventory
      RETURNING property_id;
    `,
    [
      propertyPayload.property_builder,
      propertyPayload.property_class,
      propertyPayload.building_type,
      propertyPayload.block_lot,
      propertyPayload.legal_plan,
      propertyPayload.community,
      propertyPayload.address,
      propertyPayload.garage_type,
      propertyPayload.beds,
      propertyPayload.baths,
      propertyPayload.size,
      propertyPayload.possession,
      propertyPayload.property_style,
      propertyPayload.model,
      propertyPayload.zero_lot_line,
      propertyPayload.is_our_inventory
    ]
  );

  const propertyId = upsertResult.rows[0]?.property_id;
  const inserted = !previous;
  if (!propertyId) return { inserted: false, updated: false, transactionInserted: false, action: null };

  const txResult = await client.query(
    `
      INSERT INTO transactions (
        property_id,
        status,
        list_price,
        sold_price,
        sold_date,
        mls_source,
        updated_on
      )
      VALUES ($1, $2, $3, $4, $5, $6, now())
      RETURNING transaction_id
    `,
    [
      propertyId,
      transactionPayload.status,
      transactionPayload.list_price,
      null,
      transactionPayload.sold_date,
      'Buildbase API'
    ]
  );

  const action: RowAction = {
    propertyId,
    operation: inserted ? 'insert' : 'update',
    previousProperty: previous,
    previousTransaction: previous?.latest_transaction ?? null,
    createdTransactionId: txResult.rows[0]?.transaction_id
  };

  return {
    inserted,
    updated: !inserted,
    transactionInserted: true,
    action
  };
};

export const applyBuildbasePreviewRows = async (incomingRows: any[], actor?: Actor) => {
  const rows = Array.isArray(incomingRows) ? incomingRows : [];
  const summary = {
    receivedRows: rows.length,
    processedRows: 0,
    propertiesInserted: 0,
    propertiesUpdated: 0,
    transactionsInserted: 0,
    skippedRows: 0
  };

  const actions: RowAction[] = [];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const row of rows) {
      if (!row?.property?.community || !row?.property?.block_lot || !row?.property?.address) {
        summary.skippedRows += 1;
        continue;
      }

      const result = await upsertFromPreviewRow(client, row as NormalizedPreviewRow);
      summary.processedRows += 1;
      if (result.inserted) summary.propertiesInserted += 1;
      if (result.updated) summary.propertiesUpdated += 1;
      if (result.transactionInserted) summary.transactionsInserted += 1;
      if (result.action) actions.push(result.action);
    }

    const batchResult = await client.query(
      `
        INSERT INTO buildbase_sync_batches (applied_by_user_id, applied_by_email, summary, row_actions)
        VALUES ($1, $2, $3::jsonb, $4::jsonb)
        RETURNING batch_id
      `,
      [actor?.id ?? null, actor?.email ?? null, JSON.stringify(summary), JSON.stringify(actions)]
    );

    await client.query('COMMIT');

    await logBuildbaseEvent('Apply', 'Completed', actor ?? {}, {
      batchId: batchResult.rows[0]?.batch_id,
      summary
    });

    return {
      summary,
      batchId: batchResult.rows[0]?.batch_id
    };
  } catch (error) {
    await client.query('ROLLBACK');
    await logBuildbaseEvent('Apply', 'Failed', actor ?? {}, {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    throw error;
  } finally {
    client.release();
  }
};

const restorePreviousProperty = async (client: any, propertyId: string, previousProperty: Record<string, any>) => {
  await client.query(
    `
      UPDATE properties
      SET
        property_builder = $2,
        year_built = $3,
        property_class = $4,
        building_type = $5,
        property_style = $6,
        model = $7,
        block_lot = $8,
        legal_plan = $9,
        community = $10,
        address = $11,
        occupancy = $12,
        condo_fees = $13,
        c_dom = $14,
        dom = $15,
        flooring = $16,
        appliances_included = $17,
        jr_high_school = $18,
        sr_high_school = $19,
        garage_type = $20,
        beds = $21,
        baths = $22,
        size = $23,
        floors = $24,
        basement = $25,
        basement_dev = $26,
        separate_entrance = $27,
        possession = $28,
        landscaped = $29,
        den_level = $30,
        zero_lot_line = $31,
        floor_plan_url = $32,
        is_our_inventory = $33
      WHERE property_id = $1
    `,
    [
      propertyId,
      previousProperty.property_builder,
      previousProperty.year_built,
      previousProperty.property_class,
      previousProperty.building_type,
      previousProperty.property_style,
      previousProperty.model,
      previousProperty.block_lot,
      previousProperty.legal_plan,
      previousProperty.community,
      previousProperty.address,
      previousProperty.occupancy,
      previousProperty.condo_fees,
      previousProperty.c_dom,
      previousProperty.dom,
      previousProperty.flooring,
      previousProperty.appliances_included,
      previousProperty.jr_high_school,
      previousProperty.sr_high_school,
      previousProperty.garage_type,
      previousProperty.beds,
      previousProperty.baths,
      previousProperty.size,
      previousProperty.floors,
      previousProperty.basement,
      previousProperty.basement_dev,
      previousProperty.separate_entrance,
      previousProperty.possession,
      previousProperty.landscaped,
      previousProperty.den_level,
      previousProperty.zero_lot_line,
      previousProperty.floor_plan_url,
      previousProperty.is_our_inventory
    ]
  );
};

const restorePreviousTransaction = async (client: any, previousTransaction: Record<string, any>) => {
  await client.query(
    `
      INSERT INTO transactions (
        property_id, status, dom, mls_number, mls_source, list_price, sold_price, sold_date, updated_on
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    `,
    [
      previousTransaction.property_id,
      previousTransaction.status,
      previousTransaction.dom,
      previousTransaction.mls_number,
      previousTransaction.mls_source,
      previousTransaction.list_price,
      previousTransaction.sold_price,
      previousTransaction.sold_date,
      previousTransaction.updated_on
    ]
  );
};

export const rollbackLatestBuildbaseApply = async (actor?: Actor) => {
  const client = await pool.connect();
  try {
    const latestBatch = await client.query(
      `
        SELECT *
        FROM buildbase_sync_batches
        WHERE rolled_back_at IS NULL
        ORDER BY applied_at DESC
        LIMIT 1
      `
    );

    const batch = latestBatch.rows[0];
    if (!batch) {
      throw new Error('No BuildBase apply batch available to rollback.');
    }

    const actions: RowAction[] = Array.isArray(batch.row_actions) ? batch.row_actions : [];

    await client.query('BEGIN');

    for (const action of actions) {
      if (action.createdTransactionId) {
        await client.query('DELETE FROM transactions WHERE transaction_id = $1', [action.createdTransactionId]);
      }
    }

    for (const action of [...actions].reverse()) {
      if (action.operation === 'insert') {
        await client.query('DELETE FROM properties WHERE property_id = $1', [action.propertyId]);
        continue;
      }

      if (action.previousProperty) {
        await restorePreviousProperty(client, action.propertyId, action.previousProperty);
      }

      if (action.previousTransaction) {
        await restorePreviousTransaction(client, action.previousTransaction);
      }
    }

    await client.query(
      `
        UPDATE buildbase_sync_batches
        SET rolled_back_at = now(),
            rolled_back_by_user_id = $2
        WHERE batch_id = $1
      `,
      [batch.batch_id, actor?.id ?? null]
    );

    await client.query('COMMIT');

    await logBuildbaseEvent('Rollback', 'Completed', actor ?? {}, {
      batchId: batch.batch_id,
      affectedRows: actions.length
    });

    return {
      batchId: batch.batch_id,
      affectedRows: actions.length
    };
  } catch (error) {
    await client.query('ROLLBACK');
    await logBuildbaseEvent('Rollback', 'Failed', actor ?? {}, {
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    throw error;
  } finally {
    client.release();
  }
};

export const getBuildbaseSyncActivity = async () => {
  const eventsResult = await pool.query(
    `
      SELECT
        e.event_id,
        e.event_type,
        e.event_status,
        e.user_id,
        COALESCE(u.full_name, e.user_email, 'System') AS user_name,
        COALESCE(u.access_role, e.user_role) AS user_role,
        COALESCE(u.job_title, u.professional_role) AS user_title,
        e.details,
        e.created_at
      FROM buildbase_sync_events e
      LEFT JOIN users u ON u.userid = e.user_id
      ORDER BY e.created_at DESC
      LIMIT 30
    `
  );

  const batchesResult = await pool.query(
    `
      SELECT
        b.batch_id,
        b.applied_at,
        b.applied_by_user_id,
        COALESCE(u.full_name, b.applied_by_email, 'Unknown') AS applied_by_name,
        COALESCE(u.access_role, 'Unknown') AS applied_by_role,
        COALESCE(u.job_title, u.professional_role) AS applied_by_title,
        b.summary,
        b.rolled_back_at,
        b.rolled_back_by_user_id
      FROM buildbase_sync_batches b
      LEFT JOIN users u ON u.userid = b.applied_by_user_id
      ORDER BY b.applied_at DESC
      LIMIT 10
    `
  );

  return {
    events: eventsResult.rows,
    batches: batchesResult.rows
  };
};

export const syncBuildbaseInventory = async (actor?: Actor) => {
  const preview = await previewBuildbaseInventory(actor);
  const rowsWithPositiveListPrice = (preview.rows ?? []).filter((row: any) => {
    const listPrice = Number(row?.transaction?.list_price ?? 0);
    return Number.isFinite(listPrice) && listPrice > 0;
  });

  return applyBuildbasePreviewRows(rowsWithPositiveListPrice, actor);
};

const ensureScheduleRow = async () => {
  await pool.query(`
    INSERT INTO buildbase_sync_schedule (enabled, run_at_time, timezone)
    SELECT false, '02:00', 'America/Edmonton'
    WHERE NOT EXISTS (SELECT 1 FROM buildbase_sync_schedule)
  `);
};

const mapScheduleRow = (row: any): BuildbaseSchedule => ({
  enabled: Boolean(row.enabled),
  runAtTime: String(row.run_at_time ?? '02:00'),
  timezone: String(row.timezone ?? 'America/Edmonton'),
  lastRunAt: row.last_run_at ? new Date(row.last_run_at).toISOString() : null,
  lastStatus: row.last_status ?? null,
  lastError: row.last_error ?? null,
  updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
  updatedByUserId: row.updated_by_user_id ?? null,
  updatedByEmail: row.updated_by_email ?? null
});

export const getBuildbaseSyncSchedule = async (): Promise<BuildbaseSchedule> => {
  await ensureScheduleRow();
  const { rows } = await pool.query(`
    SELECT enabled, run_at_time, timezone, last_run_at, last_status, last_error, updated_at, updated_by_user_id, updated_by_email
    FROM buildbase_sync_schedule
    ORDER BY updated_at DESC
    LIMIT 1
  `);
  return mapScheduleRow(rows[0]);
};

export const updateBuildbaseSyncSchedule = async (
  payload: { enabled?: boolean; runAtTime?: string; timezone?: string },
  actor?: Actor
): Promise<BuildbaseSchedule> => {
  await ensureScheduleRow();

  const runAtTime = payload.runAtTime ? String(payload.runAtTime).trim() : undefined;
  const timezone = payload.timezone ? String(payload.timezone).trim() : undefined;

  if (runAtTime !== undefined && !/^([01]\d|2[0-3]):([0-5]\d)$/.test(runAtTime)) {
    throw new Error('runAtTime must be in HH:mm format');
  }
  if (timezone !== undefined && timezone.length < 3) {
    throw new Error('timezone must be a valid IANA timezone name');
  }

  const { rows } = await pool.query(
    `
      UPDATE buildbase_sync_schedule
      SET
        enabled = COALESCE($1, enabled),
        run_at_time = COALESCE($2, run_at_time),
        timezone = COALESCE($3, timezone),
        updated_at = now(),
        updated_by_user_id = $4,
        updated_by_email = $5
      WHERE schedule_id = (SELECT schedule_id FROM buildbase_sync_schedule ORDER BY updated_at DESC LIMIT 1)
      RETURNING enabled, run_at_time, timezone, last_run_at, last_status, last_error, updated_at, updated_by_user_id, updated_by_email
    `,
    [
      typeof payload.enabled === 'boolean' ? payload.enabled : null,
      runAtTime ?? null,
      timezone ?? null,
      actor?.id ?? null,
      actor?.email ?? null
    ]
  );

  return mapScheduleRow(rows[0]);
};

export const executeScheduledBuildbaseSync = async () => {
  await ensureScheduleRow();
  const schedule = await getBuildbaseSyncSchedule();
  if (!schedule.enabled) return { skipped: true, reason: 'disabled' };

  const now = new Date();
  const tzDate = now.toLocaleDateString('en-CA', { timeZone: schedule.timezone });
  const lastRunDay = schedule.lastRunAt
    ? new Date(schedule.lastRunAt).toLocaleDateString('en-CA', { timeZone: schedule.timezone })
    : null;
  if (lastRunDay === tzDate && schedule.lastStatus === 'Completed') {
    return { skipped: true, reason: 'already-ran-today' };
  }

  const parts = now.toLocaleTimeString('en-GB', {
    timeZone: schedule.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).split(':');
  const nowHour = Number(parts[0]);
  const nowMinute = Number(parts[1]);

  const scheduleParts = String(schedule.runAtTime).split(':');
  const scheduleHour = Number(scheduleParts[0]);
  const scheduleMinute = Number(scheduleParts[1]);

  if (
    !Number.isFinite(nowHour) ||
    !Number.isFinite(nowMinute) ||
    !Number.isFinite(scheduleHour) ||
    !Number.isFinite(scheduleMinute)
  ) {
    return { skipped: true, reason: 'invalid-time' };
  }

  const nowTotalMinutes = nowHour * 60 + nowMinute;
  const scheduledTotalMinutes = scheduleHour * 60 + scheduleMinute;

  if (nowTotalMinutes < scheduledTotalMinutes) {
    return { skipped: true, reason: 'too-early' };
  }

  try {
    await syncBuildbaseInventory({
      id: 'system',
      email: 'system@scheduled.buildbase',
      role: 'System'
    });

    await pool.query(`
      UPDATE buildbase_sync_schedule
      SET
        last_run_at = now(),
        last_status = 'Completed',
        last_error = NULL
      WHERE schedule_id = (SELECT schedule_id FROM buildbase_sync_schedule ORDER BY updated_at DESC LIMIT 1)
    `);
    return { skipped: false, ran: true };
  } catch (error: any) {
    await pool.query(
      `
        UPDATE buildbase_sync_schedule
        SET
          last_run_at = now(),
          last_status = 'Failed',
          last_error = $1
        WHERE schedule_id = (SELECT schedule_id FROM buildbase_sync_schedule ORDER BY updated_at DESC LIMIT 1)
      `,
      [error?.message ?? 'Unknown scheduled sync error']
    );
    throw error;
  }
};

import { pool } from '../db.js';
import { resolveCommunityName } from './communityMatcher.js';
import { fetch, Agent } from 'undici';

const buildbaseDispatcher = new Agent({
  headersTimeout: 0,
  bodyTimeout: 0
});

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
    transaction_id: string | null;
    status: string | null;
    dom: number | null;
    list_price: number | null;
    sold_price: number | null;
    sold_date: string | null;
  } | null;
  wouldUpdate: boolean;
  previewAction: 'New' | 'Update' | 'Unchanged';
  differences: Array<{
    section: 'property' | 'transaction';
    field: string;
    label: string;
    existingValue: unknown;
    newValue: unknown;
  }>;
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
    flooring: string | null;
    interiors: string | null;
    condo_fees: number | null;
    possession: string | null;
    property_style: string | null;
    model: string | null;
    den_level: string | null;
    separate_entrance: boolean | null;
    landscaped: boolean | null;
    basement: string | null;
    zero_lot_line: boolean;
    floor_plan_url: string | null;
    is_our_inventory: boolean;
  };
  transaction: {
    status: 'Active' | 'Pending' | 'Sold' | 'Expired';
    dom?: number | null;
    list_price: number | null;
    sold_price: number | null;
    sold_date: string | null;
    mls_source: 'Buildbase API';
  };
};


const normalizeBuildbaseStatusKey = (value: any): string =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s*[-/]\s*/g, ' ')
    .replace(/\s+/g, ' ');

const statusMap: Record<string, 'Active' | 'Pending' | 'Sold' | 'Expired'> = {
  available: 'Active',
  'available internal only': 'Active',
  sold: 'Sold',
  conditional: 'Pending',
  written: 'Pending',
};

const allowedBuildbaseCommunityNames = new Set([
  'Cambrian Duplexes',
  'Cambrian ZLL',
  'Edgemont ZLL',
  'Woodhaven',
  'Woodhaven Edgemont',
  'Cherot Duplexes',
  'Cherot ZLL',
  'Copperhaven Duplex',
  'Glenridding Ravine Townhomes',
  'Chapelle',

  'KeswickDup',
  'Keswick SF Level 1',
  'Keswick Townhomes',
  'Keswick ZLL',

  'Kinglet Gardens',
  'Starling South',
  'Hawks Ridge',
  'Kinglet Gardens ZLL',
  'Mattson Duplexes'
]);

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

const normalizeStatus = (value: any): 'Active' | 'Pending' | 'Sold' | 'Expired' | null => {
  const key = normalizeBuildbaseStatusKey(value);
  return statusMap[key] ?? null;
};

const normalizeComparableStatus = (value: unknown): string | null => {
  const normalized = String(value ?? '').trim().toLowerCase();
  return normalized || null;
};

const normalizeComparableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const normalized = Number(value);
  return Number.isFinite(normalized) ? normalized : null;
};

const normalizeComparableDate = (value: unknown): string | null => {
  if (!value) return null;
  const date = new Date(value as string | number | Date);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
};

const hasTransactionSnapshotChange = (
  previous: NormalizedPreviewRow['existingTransaction'],
  next: NormalizedPreviewRow['transaction']
) => {
  if (!previous) return true;

  return (
    normalizeComparableStatus(previous.status) !== normalizeComparableStatus(next.status) ||
    normalizeComparableNumber(previous.dom) !== normalizeComparableNumber(next.dom) ||
    normalizeComparableNumber(previous.list_price) !== normalizeComparableNumber(next.list_price) ||
    normalizeComparableNumber(previous.sold_price) !== normalizeComparableNumber(next.sold_price) ||
    normalizeComparableDate(previous.sold_date) !== normalizeComparableDate(next.sold_date)
  );
};

const comparableValue = (value: unknown) => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const normalized = String(value).trim().toLowerCase();
  if (/^-?\d+(\.\d+)?$/.test(normalized)) return Number(normalized);
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return normalized;
};

const previewPropertyFields = [
  ['address', 'Address'],
  ['property_builder', 'Builder'],
  ['property_class', 'Property Class'],
  ['building_type', 'Building Type'],
  ['garage_type', 'Garage Type'],
  ['interiors', 'Interiors'],
  ['beds', 'Beds'],
  ['baths', 'Baths'],
  ['size', 'Size'],
  ['possession', 'Possession'],
  ['model', 'Model'],
  ['zero_lot_line', 'Zero Lot Line']
] as const;

const previewTransactionFields = [
  ['status', 'Status'],
  ['dom', 'DOM'],
  ['list_price', 'List Price'],
  ['sold_price', 'Sold Price'],
  ['sold_date', 'Sold Date']
] as const;

const getBuildbaseSourceStatuses = (listing: BuildbaseListing): string[] =>
  [listing?.saleStatus, listing?.lotSaleStatus, listing?.jobStatus]
    .map(normalizeBuildbaseStatusKey)
    .filter(Boolean);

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

  if (normalized.includes('surface')) return 'Surface';
  if (normalized.includes('parking pad')) return 'Parking Pad';

  const isAttached = normalized.includes('attach');
  const isDetached = normalized.includes('detach') || normalized.includes('detatch');

  if (normalized.includes('double') && isDetached) return 'Double Detached';
  if (normalized.includes('double') && isAttached) return 'Double Attached';
  if (normalized.includes('single') && isDetached) return 'Single Detached';
  if (normalized.includes('single') && isAttached) return 'Single Attached';
  if (normalized.includes('triple') && isDetached) return 'Triple Detached';
  if (normalized.includes('triple') && isAttached) return 'Triple Attached';

  return toTitleCase(normalized.replace(/\bgarage\b/g, ' ').replace(/\s+/g, ' ').trim());
};

const buildbasePossessionDescriptions: Record<string, string> = {
  'quick possessions homes ready immediately or within 6 months': 'Ready now or within 6 months',
  'under construction homes ready within 6 12 months': 'Expected possession in 6–12 months',
  'under construction homes ready within 12 months': 'Expected possession within 12 months'
};

const normalizePossessionDescription = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[\u2010-\u2015-]+/g, ' ')
    .replace(/\s+/g, ' ');

const getPossessionLabel = (group: BuildbaseGroup): string | null => {
  const title = String(group?.title ?? '').trim();
  const subtitle = String(group?.subtitle ?? '').trim();
  if (!title && !subtitle) return null;

  const sourceDescription = [title, subtitle].filter(Boolean).join(' - ');
  return buildbasePossessionDescriptions[normalizePossessionDescription(sourceDescription)]
    ?? sourceDescription;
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
  const appKey = process.env.BUILDBASE_APP_KEY?.trim();
  const clientId = process.env.BUILDBASE_CLIENT_ID?.trim();
  const regionId = process.env.BUILDBASE_REGION_ID?.trim();

  if (!appKey || !clientId || !regionId) {
    throw new Error('Missing BuildBase credentials. Please set BUILDBASE_APP_KEY, BUILDBASE_CLIENT_ID, and BUILDBASE_REGION_ID.');
  }

  const url = new URL('https://publicapi.mybuildbase.com/api/Unit/GetPaperLeafQuickPossessionList');
  url.searchParams.set('appKey', appKey);
  url.searchParams.set('clientId', clientId);
  url.searchParams.set('regionId', regionId);
  return url.toString();
};

const BUILDBASE_FETCH_ATTEMPTS = 3;


const wait = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const sourceText = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text || null;
};

const flattenBuildbaseListings = (payload: BuildbasePayload) => {
  const listings = [];

  for (const community of payload.communityListings ?? []) {
    for (const group of community.quickPossessionLists ?? []) {
      for (const listing of group.listings ?? []) {
        listings.push({
          community_name: sourceText(community.communityName),
          sub_area_name: sourceText(community.subAreaWithSubAreaImages?.subAreaDetails?.name),
          possession_group_title: sourceText(group.title),
          possession_group_subtitle: sourceText(group.subtitle),
          unit_id: sourceText(listing.unitId),
          external_id: sourceText(listing.externalID),
          unit_no: sourceText(listing.unitNo),
          block: sourceText(listing.block),
          lot: sourceText(listing.lot),
          address: sourceText(listing.address),
          model: sourceText(listing.model),
          house_type: sourceText(listing.houseType),
          legal_condo_unit_no: sourceText(listing.legalCondoUnitNo),
          sale_status: sourceText(listing.saleStatus),
          lot_sale_status: sourceText(listing.lotSaleStatus),
          job_status: sourceText(listing.jobStatus),
          garage_type: sourceText(listing.lU_GarageType_GarageType),
          parking: sourceText(listing.parking),
          bedrooms: toNumber(listing.bedroom),
          bathrooms: toNumber(listing.bathroom),
          half_bathrooms: toNumber(listing.halfBathroom),
          area: toNumber(listing.area),
          list_price: toNumber(listing.listPrice),
          price: toNumber(listing.price),
          days_on_market: toNumber(listing.dom ?? listing.daysOnMarket),
          colour_board: sourceText(listing.depColourBoard ?? listing.depColoredBoard),
          source_data: listing
        });
      }
    }
  }

  return listings;
};

const saveBuildbaseApiSnapshot = async (payload: BuildbasePayload) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const snapshot = await client.query(
      `
        INSERT INTO buildbase_api_snapshots (payload)
        VALUES ($1::jsonb)
        RETURNING snapshot_id, fetched_at
      `,
      [JSON.stringify(payload)]
    );
    const { snapshot_id: snapshotId, fetched_at: fetchedAt } = snapshot.rows[0];
    const listings = flattenBuildbaseListings(payload);

    if (listings.length) {
      await client.query(
        `
          INSERT INTO buildbase_api_listings (
            snapshot_id, fetched_at, community_name, sub_area_name,
            possession_group_title, possession_group_subtitle, unit_id, external_id,
            unit_no, block, lot, address, model, house_type, legal_condo_unit_no,
            sale_status, lot_sale_status, job_status, garage_type, parking,
            bedrooms, bathrooms, half_bathrooms, area, list_price, price,
            days_on_market, colour_board, source_data
          )
          SELECT $1, $2, row.*
          FROM jsonb_to_recordset($3::jsonb) AS row(
            community_name TEXT, sub_area_name TEXT,
            possession_group_title TEXT, possession_group_subtitle TEXT,
            unit_id TEXT, external_id TEXT, unit_no TEXT, block TEXT, lot TEXT,
            address TEXT, model TEXT, house_type TEXT, legal_condo_unit_no TEXT,
            sale_status TEXT, lot_sale_status TEXT, job_status TEXT,
            garage_type TEXT, parking TEXT, bedrooms NUMERIC, bathrooms NUMERIC,
            half_bathrooms NUMERIC, area NUMERIC, list_price NUMERIC, price NUMERIC,
            days_on_market NUMERIC, colour_board TEXT, source_data JSONB
          )
        `,
        [snapshotId, fetchedAt, JSON.stringify(listings)]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const fetchBuildbasePayload = async (): Promise<BuildbasePayload> => {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= BUILDBASE_FETCH_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(buildbaseUrl(), {
        headers: { Accept: 'application/json' },
       dispatcher: buildbaseDispatcher
      });
      const responseBody = await response.text();

      if (!response.ok) {
        const message = responseBody.trim() || response.statusText || 'empty response body';
        const error = new Error(`BuildBase sync failed (${response.status}): ${message.slice(0, 500)}`);

        // Authentication and other client errors will not improve on retry.
        if (response.status < 500 && response.status !== 429) throw error;
        lastError = error;
      } else if (!responseBody.trim()) {
        // BuildBase occasionally closes a successful response without sending
        // its JSON body. Treat that as transient rather than passing it to
        // response.json(), which only produces "Unexpected end of JSON input".
        lastError = new Error(`BuildBase returned an empty response (HTTP ${response.status})`);
      } else {
        let payload: BuildbasePayload | null = null;
        try {
          payload = JSON.parse(responseBody) as BuildbasePayload;
        } catch {
          lastError = new Error(
            `BuildBase returned invalid JSON (HTTP ${response.status}): ${responseBody.slice(0, 500)}`
          );
        }

        if (payload) {
          await saveBuildbaseApiSnapshot(payload);
          return payload;
        }
      }
    } catch (error) {
      const caughtError =
        error instanceof Error ? error : new Error(String(error));

      lastError = caughtError;

      // Do not retry explicit non-retryable HTTP errors.
      if (
        /BuildBase sync failed \(4\d\d\)/.test(lastError.message) &&
        !/BuildBase sync failed \(429\)/.test(lastError.message)
      ) {
        throw lastError;
      }
}

    if (attempt < BUILDBASE_FETCH_ATTEMPTS) {
      await wait(attempt * 500);
    }
  }

  throw new Error(
    `BuildBase fetch failed after ${BUILDBASE_FETCH_ATTEMPTS} attempts: ${lastError?.message ?? 'Unknown error'}`
  );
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

export const cleanupBuildbaseSyncHistory = async () => {
  const [eventsResult, batchesResult] = await Promise.all([
    pool.query(`
      DELETE FROM buildbase_sync_events
      WHERE created_at < now() - INTERVAL '30 days'
    `),
    pool.query(`
      DELETE FROM buildbase_sync_batches
      WHERE applied_at < now() - INTERVAL '30 days'
    `)
  ]);

  return {
    eventsDeleted: eventsResult.rowCount ?? 0,
    batchesDeleted: batchesResult.rowCount ?? 0
  };
};

const normalizeBuildbaseRows = async (body: BuildbasePayload): Promise<NormalizedPreviewRow[]> => {
  const communityListings = Array.isArray(body?.communityListings) ? body.communityListings : [];
  const rowsByProperty = new Map<string, NormalizedPreviewRow>();

  for (const communityItem of communityListings) {
    const buildbaseCommunityName = String(communityItem?.communityName ?? '').trim();
    if (!allowedBuildbaseCommunityNames.has(buildbaseCommunityName)) {
      continue;
    }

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
        const blockLot = getBlockLot(listing);
        const address = String(listing?.address ?? '').trim();
        if (!blockLot || !address) continue;

        const modelInfo = normalizeModel(listing?.model);
        const sourceStatuses = getBuildbaseSourceStatuses(listing);
        const sourceStatusForMapping =
          sourceStatuses.find((sourceStatus) => statusMap[sourceStatus]) ?? sourceStatuses[0];
        const status = normalizeStatus(sourceStatusForMapping);
        if (status !== 'Active' && status !== 'Pending') continue;
        const listPrice = toNumber(listing?.listPrice ?? listing?.price);
        const soldPrice = null;
        const dom = toNumber(listing?.dom ?? listing?.daysOnMarket);
        const normalizedSoldDate = null;

        const row: NormalizedPreviewRow = {
          rowId: String(listing?.unitId ?? listing?.externalID ?? `${communityName}-${blockLot}`),
          sourceStatus: sourceStatusForMapping || null,
          sourceCommunity: String(rawCommunityName),
          existingPropertyId: null,
          existingLastStatus: null,
          existingTransaction: null,
          wouldUpdate: false,
          previewAction: 'New',
          differences: [],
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
            flooring: null,
            interiors: String(listing?.depColourBoard ?? listing?.depColoredBoard ?? '').trim() || null,
            condo_fees: null,
            possession: possessionLabel,
            property_style: null,
            model: modelInfo.model,
            den_level: null,
            separate_entrance: null,
            landscaped: null,
            basement: null,
            zero_lot_line: modelInfo.zeroLotLine,
            floor_plan_url: null,
            is_our_inventory: true
          },
          transaction: {
            status,
            dom,
            list_price: listPrice,
            sold_price: soldPrice,
            sold_date: normalizedSoldDate,
            mls_source: 'Buildbase API'
          }
        };

        // BuildBase can return the same home in more than one quick-possession
        // group. Applying every copy creates two transaction snapshots whenever
        // those copies contain different prices. The upsert below identifies a
        // inventory property by community/block-lot, so collapse the payload by
        // that same identity before comparing it with the database. Keep the
        // last API occurrence: it is also the value that the old sequential
        // apply left as the current (latest) transaction.
        const propertyKey = [
          row.property.community,
          row.property.block_lot
        ]
          .map((value) => String(value ?? '').trim().toLowerCase())
          .join('__');
        rowsByProperty.set(propertyKey, row);
      }
    }
  }

  const rows = [...rowsByProperty.values()];

  const keys = rows.map((row) => [row.property.community, row.property.block_lot]);
  if (!keys.length) return rows;

  const { rows: existingRows } = await pool.query(
    `
      SELECT DISTINCT ON (
        LOWER(TRIM(p.community)),
        LOWER(TRIM(p.block_lot))
      )
        p.*, t.transaction_id, t.status AS last_status, t.dom AS last_dom,
        t.list_price AS last_list_price, t.sold_price AS last_sold_price,
        t.sold_date AS last_sold_date
      FROM properties p
      LEFT JOIN LATERAL (
        SELECT transaction_id, status, dom, list_price, sold_price, sold_date
        FROM transactions
        WHERE property_id = p.property_id
        ORDER BY updated_on DESC
        LIMIT 1
      ) t ON true
      WHERE EXISTS (
        SELECT 1
        FROM jsonb_array_elements($1::jsonb) AS incoming(value)
        WHERE LOWER(TRIM(p.community)) =
              LOWER(TRIM(incoming.value ->> 'community'))
          AND LOWER(TRIM(p.block_lot)) =
              LOWER(TRIM(incoming.value ->> 'blockLot'))
      )
        AND p.is_our_inventory IS TRUE
      ORDER BY
        LOWER(TRIM(p.community)),
        LOWER(TRIM(p.block_lot)),
        p.added_date DESC NULLS LAST
    `,
    [
      JSON.stringify(
        keys.map(([community, blockLot]) => ({ community, blockLot }))
      )
    ]
  );

  const identityKey = (community: unknown, blockLot: unknown) =>
    [community, blockLot]
      .map((value) => String(value ?? '').trim().toLowerCase())
      .join('__');
  const existingMap = new Map<string, any>();
  for (const existingRow of existingRows) {
    existingMap.set(
      identityKey(existingRow.community, existingRow.block_lot),
      existingRow
    );
  }

  for (const row of rows) {
    const existing = existingMap.get(
      identityKey(
        row.property.community,
        row.property.block_lot
      )
    );
    if (!existing) continue;
    row.existingPropertyId = existing.property_id;
    row.existingLastStatus = existing.last_status ?? null;
    row.existingTransaction = {
      transaction_id: existing.transaction_id ?? null,
      status: existing.last_status ?? null,
      dom: existing.last_dom ?? null,
      list_price: existing.last_list_price ?? null,
      sold_price: existing.last_sold_price ?? null,
      sold_date: existing.last_sold_date ? new Date(existing.last_sold_date).toISOString() : null
    };
    const propertyDifferences = previewPropertyFields.flatMap(([field, label]) => {
      const newValue = row.property[field];
      if (newValue === null || newValue === undefined || newValue === '') return [];
      return comparableValue(existing[field]) === comparableValue(newValue)
        ? []
        : [{ section: 'property' as const, field, label, existingValue: existing[field] ?? null, newValue }];
    });
    const transactionDifferences = previewTransactionFields.flatMap(([field, label]) => {
      const existingValue = row.existingTransaction?.[field] ?? null;
      const newValue = row.transaction[field];
      if (newValue === null || newValue === undefined || newValue === '') return [];
      const isDate = field === 'sold_date';
      const matches = isDate
        ? normalizeComparableDate(existingValue) === normalizeComparableDate(newValue)
        : comparableValue(existingValue) === comparableValue(newValue);
      return matches
        ? []
        : [{ section: 'transaction' as const, field, label, existingValue, newValue }];
    });
    row.differences = [...propertyDifferences, ...transactionDifferences];
    row.wouldUpdate = row.differences.length > 0;
    row.previewAction = row.wouldUpdate ? 'Update' : 'Unchanged';
  }

  return rows;
};

export const previewBuildbaseInventory = async (actor?: Actor) => {
  try {
    const rawPayload = await fetchBuildbasePayload();
    const rows = await normalizeBuildbaseRows(rawPayload);

    const metrics = {
      totalFetched: rows.length,
      newProperties: rows.filter((row) => row.previewAction === 'New').length,
      updates: rows.filter((row) => row.previewAction === 'Update').length,
      unchanged: rows.filter((row) => row.previewAction === 'Unchanged').length,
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
  blockLot: string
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
      WHERE LOWER(TRIM(p.community)) = LOWER(TRIM($1::jsonb ->> 'community'))
        AND LOWER(TRIM(p.block_lot)) = LOWER(TRIM($1::jsonb ->> 'blockLot'))
        AND p.is_our_inventory IS TRUE
      ORDER BY p.added_date DESC NULLS LAST
      LIMIT 1
    `,
    [JSON.stringify({ community, blockLot })]
  );

  return result.rows[0] ?? null;
};


const applyModelDefaultsForNewProperty = async (
  client: any,
  propertyPayload: NormalizedPreviewRow['property']
) => {
  if (!propertyPayload.model) return propertyPayload;

  const { rows } = await client.query(
    `
      SELECT beds, baths, size, flooring, condo_fees, garage_type,
        property_class, building_type, property_style, den_level, side_entry,
        landscaped, basement, zero_lot_line, floor_plan_url
      FROM model_defaults
      WHERE LOWER(TRIM(model_type)) = LOWER(TRIM($1))
      LIMIT 1
    `,
    [propertyPayload.model]
  );
  const defaults = rows[0];
  if (!defaults) return propertyPayload;

  // A matching model definition is authoritative for every value it defines.
  // Null defaults do not erase useful values supplied by BuildBase.
  return {
    ...propertyPayload,
    beds: defaults.beds ?? propertyPayload.beds,
    baths: defaults.baths ?? propertyPayload.baths,
    size: defaults.size ?? propertyPayload.size,
    flooring: defaults.flooring ?? propertyPayload.flooring,
    condo_fees: defaults.condo_fees ?? propertyPayload.condo_fees,
    garage_type: defaults.garage_type ?? propertyPayload.garage_type,
    property_class: defaults.property_class ?? propertyPayload.property_class,
    building_type: defaults.building_type ?? propertyPayload.building_type,
    property_style: defaults.property_style ?? propertyPayload.property_style,
    den_level: defaults.den_level ?? propertyPayload.den_level,
    separate_entrance: defaults.side_entry ?? propertyPayload.separate_entrance,
    landscaped: defaults.landscaped ?? propertyPayload.landscaped,
    basement: defaults.basement ?? propertyPayload.basement,
    zero_lot_line: defaults.zero_lot_line ?? propertyPayload.zero_lot_line,
    floor_plan_url: defaults.floor_plan_url ?? propertyPayload.floor_plan_url
  };
};

const upsertFromPreviewRow = async (client: any, row: NormalizedPreviewRow) => {
  const propertyPayload = row.property;
  const transactionPayload = row.transaction;

  const previous = await fetchPreviousSnapshot(
    client,
    propertyPayload.community,
    propertyPayload.block_lot
  );
  const newPropertyPayload = previous
    ? propertyPayload
    : await applyModelDefaultsForNewProperty(client, propertyPayload);
  const previousTransaction = previous?.latest_transaction ?? null;
  const effectiveTransactionPayload = previousTransaction
    ? {
        ...transactionPayload,
        dom: transactionPayload.dom ?? previousTransaction.dom ?? null,
        list_price: transactionPayload.list_price ?? previousTransaction.list_price ?? null,
        sold_price: transactionPayload.sold_price ?? previousTransaction.sold_price ?? null,
        sold_date: transactionPayload.sold_date ?? previousTransaction.sold_date ?? null
      }
    : transactionPayload;

  const upsertResult = previous
    ? await client.query(
        `
          UPDATE properties SET
            address = COALESCE(NULLIF($2, ''), address),
            property_builder = COALESCE($3, property_builder),
            property_class = COALESCE($4, property_class),
            building_type = COALESCE($5, building_type),
            garage_type = COALESCE($6, garage_type),
            interiors = COALESCE($7, interiors),
            beds = COALESCE($8, beds),
            baths = COALESCE($9, baths),
            size = COALESCE($10, size),
            possession = COALESCE($11, possession),
            model = COALESCE($12, model),
            zero_lot_line = $13,
            is_our_inventory = TRUE
          WHERE property_id = $1
          RETURNING property_id;
        `,
        [
          previous.property_id,
          propertyPayload.address,
          propertyPayload.property_builder,
          propertyPayload.property_class,
          propertyPayload.building_type,
          propertyPayload.garage_type,
          propertyPayload.interiors,
          propertyPayload.beds,
          propertyPayload.baths,
          propertyPayload.size,
          propertyPayload.possession,
          propertyPayload.model,
          propertyPayload.zero_lot_line
        ]
      )
    : await client.query(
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
            flooring,
            interiors,
            condo_fees,
            possession,
            property_style,
            model,
            den_level,
            separate_entrance,
            landscaped,
            basement,
            zero_lot_line,
            floor_plan_url,
            is_our_inventory
          )
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
          RETURNING property_id;
        `,
        [
          newPropertyPayload.property_builder,
          newPropertyPayload.property_class,
          newPropertyPayload.building_type,
          newPropertyPayload.block_lot,
          newPropertyPayload.legal_plan,
          newPropertyPayload.community,
          newPropertyPayload.address,
          newPropertyPayload.garage_type,
          newPropertyPayload.beds,
          newPropertyPayload.baths,
          newPropertyPayload.size,
          newPropertyPayload.flooring,
          newPropertyPayload.interiors,
          newPropertyPayload.condo_fees,
          newPropertyPayload.possession,
          newPropertyPayload.property_style,
          newPropertyPayload.model,
          newPropertyPayload.den_level,
          newPropertyPayload.separate_entrance,
          newPropertyPayload.landscaped,
          newPropertyPayload.basement,
          newPropertyPayload.zero_lot_line,
          newPropertyPayload.floor_plan_url,
          newPropertyPayload.is_our_inventory
        ]
      );

  const propertyId = upsertResult.rows[0]?.property_id;
  const inserted = !previous;
  if (!propertyId) return { inserted: false, updated: false, transactionInserted: false, transactionUpdated: false, action: null };

  const shouldInsertTransaction = inserted || hasTransactionSnapshotChange(previousTransaction, effectiveTransactionPayload);

  if (shouldInsertTransaction) {
    await client.query(
      `
        INSERT INTO transactions (
          property_id,
          status,
          dom,
          list_price,
          sold_price,
          sold_date,
          mls_source,
          updated_on
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, now())
        RETURNING transaction_id
      `,
      [
        propertyId,
        effectiveTransactionPayload.status,
        normalizeComparableNumber(effectiveTransactionPayload.dom),
        effectiveTransactionPayload.list_price,
        effectiveTransactionPayload.sold_price,
        effectiveTransactionPayload.sold_date,
        'Buildbase API'
      ]
    );

    return {
      inserted,
      updated: !inserted,
      transactionInserted: true,
      transactionUpdated: false
    };
  }

  const latestTransaction = previousTransaction;
  if (latestTransaction?.transaction_id) {
    await client.query(
      `
        UPDATE transactions
        SET updated_on = now()
        WHERE transaction_id = $1
      `,
      [latestTransaction.transaction_id]
    );

    return {
      inserted,
      updated: !inserted,
      transactionInserted: false,
      transactionUpdated: true
    };
  }

  return {
    inserted,
    updated: !inserted,
    transactionInserted: false,
    transactionUpdated: false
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
    transactionsUpdated: 0,
    skippedRows: 0
  };


  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const row of rows) {
      if (
        !row?.property?.community ||
        !row?.property?.block_lot ||
        !row?.property?.address ||
        !['Active', 'Pending'].includes(row?.transaction?.status)
      ) {
        summary.skippedRows += 1;
        continue;
      }

      const result = await upsertFromPreviewRow(client, row as NormalizedPreviewRow);
      summary.processedRows += 1;
      if (result.inserted) summary.propertiesInserted += 1;
      if (result.updated) summary.propertiesUpdated += 1;
      if (result.transactionInserted) summary.transactionsInserted += 1;
      if (result.transactionUpdated) summary.transactionsUpdated += 1;
    }

    const batchResult = await client.query(
      `
        INSERT INTO buildbase_sync_batches (applied_by_user_id, applied_by_email, summary)
        VALUES ($1, $2, $3::jsonb)
        RETURNING batch_id
      `,
      [actor?.id ?? null, actor?.email ?? null, JSON.stringify(summary)]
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

export const rollbackLatestBuildbaseApply = async (actor?: Actor) => {
  await logBuildbaseEvent('Rollback', 'Failed', actor ?? {}, {
    error: 'Rollback no longer supported: row_actions capture has been removed from buildbase_sync_batches.'
  });
  throw new Error('Rollback is no longer supported for BuildBase batches.');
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
      WHERE e.created_at >= now() - INTERVAL '30 days'
      ORDER BY e.created_at DESC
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
      WHERE b.applied_at >= now() - INTERVAL '30 days'
      ORDER BY b.applied_at DESC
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
        last_run_at = CASE
          WHEN ($1::boolean IS TRUE AND enabled IS FALSE)
            OR ($2::text IS NOT NULL AND $2::text IS DISTINCT FROM run_at_time)
            OR ($3::text IS NOT NULL AND $3::text IS DISTINCT FROM timezone)
          THEN NULL
          ELSE last_run_at
        END,
        last_status = CASE
          WHEN ($1::boolean IS TRUE AND enabled IS FALSE)
            OR ($2::text IS NOT NULL AND $2::text IS DISTINCT FROM run_at_time)
            OR ($3::text IS NOT NULL AND $3::text IS DISTINCT FROM timezone)
          THEN 'Scheduled'
          ELSE last_status
        END,
        last_error = CASE
          WHEN ($1::boolean IS TRUE AND enabled IS FALSE)
            OR ($2::text IS NOT NULL AND $2::text IS DISTINCT FROM run_at_time)
            OR ($3::text IS NOT NULL AND $3::text IS DISTINCT FROM timezone)
          THEN NULL
          ELSE last_error
        END,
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

  // The scheduler runs in every server process and ticks once per minute. Hold a
  // database-level lock for the entire sync so overlapping ticks or app replicas
  // cannot start another daily sync before the first one records completion.
  const lockClient = await pool.connect();
  let lockAcquired = false;
  try {
    const lockResult = await lockClient.query(`
      SELECT pg_try_advisory_lock(hashtext('mosaic-buildbase-scheduled-sync')) AS acquired
    `);
    lockAcquired = Boolean(lockResult.rows[0]?.acquired);
    if (!lockAcquired) {
      return { skipped: true, reason: 'already-running' };
    }

    // Another process may have completed today's run between the initial
    // schedule check and this process acquiring the lock.
    const lockedSchedule = await getBuildbaseSyncSchedule();
    const lockedRunDay = lockedSchedule.lastRunAt
      ? new Date(lockedSchedule.lastRunAt).toLocaleDateString('en-CA', { timeZone: lockedSchedule.timezone })
      : null;
    const lockedToday = new Date().toLocaleDateString('en-CA', { timeZone: lockedSchedule.timezone });
    if (lockedRunDay === lockedToday && lockedSchedule.lastStatus === 'Completed') {
      return { skipped: true, reason: 'already-ran-today' };
    }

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
  } finally {
    try {
      if (lockAcquired) {
        await lockClient.query(`
          SELECT pg_advisory_unlock(hashtext('mosaic-buildbase-scheduled-sync'))
        `);
      }
    } finally {
      lockClient.release();
    }
  }
};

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

type NormalizedPreviewRow = {
  rowId: string;
  sourceStatus: string | null;
  sourceCommunity: string;
  existingPropertyId: string | null;
  existingLastStatus: string | null;
  wouldUpdate: boolean;
  property: {
    property_builder: string;
    property_class: string | null;
    building_type: string | null;
    block_lot: string;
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

const statusMap: Record<string, 'Active' | 'Pending' | 'Sold' | 'Expired'> = {
  available: 'Active',
  closed: 'Sold',
  sold: 'Sold',
  conditional: 'Pending'
};

const toNumber = (value: any): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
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
          wouldUpdate: false,
          property: {
            property_builder: 'Rohit Homes',
            property_class: normalizePropertyClass(listing),
            building_type: normalizeBuildingType(listing?.houseType),
            block_lot: blockLot,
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

  const keys = rows.map((row) => [row.property.community, row.property.block_lot]);
  if (!keys.length) return rows;

  const { rows: existingRows } = await pool.query(
    `
      SELECT p.property_id, p.community, p.block_lot, t.status AS last_status
      FROM properties p
      LEFT JOIN LATERAL (
        SELECT status
        FROM transactions
        WHERE property_id = p.property_id
        ORDER BY updated_on DESC
        LIMIT 1
      ) t ON true
      WHERE (p.community, p.block_lot) IN (
        SELECT * FROM UNNEST($1::text[], $2::text[])
      )
    `,
    [keys.map((k) => k[0]), keys.map((k) => k[1])]
  );

  const existingMap = new Map(
    existingRows.map((row: any) => [`${row.community}__${row.block_lot}`, row])
  );

  for (const row of rows) {
    const existing = existingMap.get(`${row.property.community}__${row.property.block_lot}`);
    if (!existing) continue;
    row.existingPropertyId = existing.property_id;
    row.existingLastStatus = existing.last_status ?? null;
    row.wouldUpdate = true;
  }

  return rows;
};

export const previewBuildbaseInventory = async () => {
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

  return {
    fetchedAt: new Date().toISOString(),
    metrics,
    rows
  };
};

const upsertFromPreviewRow = async (client: any, row: NormalizedPreviewRow) => {
  const propertyPayload = row.property;
  const transactionPayload = row.transaction;

  const upsertResult = await client.query(
    `
      INSERT INTO properties (
        property_builder,
        property_class,
        building_type,
        block_lot,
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
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      ON CONFLICT (community, block_lot)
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
      RETURNING property_id, (xmax = 0) AS inserted;
    `,
    [
      propertyPayload.property_builder,
      propertyPayload.property_class,
      propertyPayload.building_type,
      propertyPayload.block_lot,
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
  const inserted = Boolean(upsertResult.rows[0]?.inserted);
  if (!propertyId) return { inserted: false, updated: false, transactionInserted: false };

  await client.query(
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

  return {
    inserted,
    updated: !inserted,
    transactionInserted: true
  };
};

export const applyBuildbasePreviewRows = async (incomingRows: any[]) => {
  const rows = Array.isArray(incomingRows) ? incomingRows : [];
  const summary = {
    receivedRows: rows.length,
    processedRows: 0,
    propertiesInserted: 0,
    propertiesUpdated: 0,
    transactionsInserted: 0,
    skippedRows: 0
  };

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
    }

    await client.query('COMMIT');
    return summary;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const syncBuildbaseInventory = async () => {
  const preview = await previewBuildbaseInventory();
  return applyBuildbasePreviewRows(preview.rows);
};

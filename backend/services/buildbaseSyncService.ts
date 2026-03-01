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

export const syncBuildbaseInventory = async () => {
  const response = await fetch(buildbaseUrl());
  if (!response.ok) {
    const payload = await response.text();
    throw new Error(`BuildBase sync failed (${response.status}): ${payload.slice(0, 500)}`);
  }

  const body = (await response.json()) as BuildbasePayload;
  const communityListings = Array.isArray(body?.communityListings)
    ? body.communityListings
    : [];

  const client = await pool.connect();
  const summary = {
    communityCount: communityListings.length,
    groupsProcessed: 0,
    listingsProcessed: 0,
    propertiesInserted: 0,
    propertiesUpdated: 0,
    transactionsInserted: 0,
    skippedListings: 0
  };

  try {
    await client.query('BEGIN');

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
        summary.groupsProcessed += 1;
        const possessionLabel = getPossessionLabel(group);
        const listings = Array.isArray(group?.listings) ? group.listings : [];

        for (const listing of listings) {
          summary.listingsProcessed += 1;

          const blockLot = getBlockLot(listing);
          const address = String(listing?.address ?? '').trim();
          if (!blockLot || !address) {
            summary.skippedListings += 1;
            continue;
          }

          const modelInfo = normalizeModel(listing?.model);
          const propertyPayload = {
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
            property_style: modelInfo.model,
            model: modelInfo.model,
            zero_lot_line: modelInfo.zeroLotLine,
            is_our_inventory: true
          };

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
          if (!propertyId) {
            summary.skippedListings += 1;
            continue;
          }

          if (inserted) summary.propertiesInserted += 1;
          else summary.propertiesUpdated += 1;

          const status = normalizeStatus(
            listing?.saleStatus || listing?.lotSaleStatus || listing?.jobStatus
          );
          const listPrice = toNumber(listing?.listPrice ?? listing?.price);
          const soldDateRaw = listing?.actualDateClosed ?? listing?.lastConditionRemovalDate;
          const soldDate = status === 'Sold' && soldDateRaw ? new Date(soldDateRaw) : null;
          const normalizedSoldDate = soldDate && !Number.isNaN(soldDate.getTime()) ? soldDate.toISOString() : null;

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
              status,
              listPrice,
              status === 'Sold' ? listPrice : null,
              normalizedSoldDate,
              'Buildbase API'
            ]
          );

          summary.transactionsInserted += 1;
        }
      }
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

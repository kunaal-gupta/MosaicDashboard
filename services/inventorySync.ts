import { COMMUNITIES, INVENTORY_DATA, SALES_DATA } from '../constants';
import { Community, InventoryItem, SalesItem } from '../types';

const STORAGE_KEY = 'mozaic_inventory_dataset_v1';

interface BuildBaseListing {
  unitId?: string;
  externalID?: string;
  unitNo?: string;
  address?: string;
  bedroom?: number;
  bathroom?: number;
  halfBathroom?: number;
  lU_GarageType_GarageType?: string;
  houseType?: string;
  area?: number;
  listPrice?: number;
  saleStatus?: string;
  model?: string;
}

interface BuildBaseQuickPossessionGroup {
  title?: string;
  subtitle?: string;
  listings?: BuildBaseListing[];
}

interface BuildBaseCommunityListing {
  communityName?: string;
  quickPossessionLists?: BuildBaseQuickPossessionGroup[];
  subAreaWithSubAreaImages?: {
    subAreaDetails?: {
      name?: string;
    };
  };
}

interface BuildBaseResponse {
  communityListings?: BuildBaseCommunityListing[];
}

export interface InventoryDataset {
  communities: Community[];
  inventoryByCommunity: Record<string, InventoryItem[]>;
  salesByCommunity: Record<string, SalesItem[]>;
  lastSyncAt: string | null;
  source: 'seed' | 'buildbase';
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const mapStatus = (status?: string): InventoryItem['status'] => {
  const normalized = (status || '').toLowerCase();
  if (normalized === 'available') return 'Available';
  if (normalized === 'conditional') return 'Pending';
  return 'Sold';
};

const formatCurrency = (value?: number) => {
  if (!value || Number.isNaN(value)) return '$0';
  return new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(value);
};

const inferCommunityType = (items: InventoryItem[]): Community['type'] => {
  const sample = items[0]?.type?.toLowerCase() || '';
  if (sample.includes('town')) return 'Townhouse';
  if (sample.includes('duplex')) return 'Duplex';
  if (sample.includes('estate')) return 'Estate';
  return 'Single Family';
};

const buildDatasetFromSeed = (): InventoryDataset => ({
  communities: COMMUNITIES,
  inventoryByCommunity: INVENTORY_DATA,
  salesByCommunity: SALES_DATA,
  source: 'seed',
  lastSyncAt: null,
});

export const loadInventoryDataset = (): InventoryDataset => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return buildDatasetFromSeed();

  try {
    const parsed = JSON.parse(saved) as InventoryDataset;
    if (!parsed.communities || !parsed.inventoryByCommunity || !parsed.salesByCommunity) {
      return buildDatasetFromSeed();
    }
    return parsed;
  } catch {
    return buildDatasetFromSeed();
  }
};

export const syncRohitBuildbaseInventory = async (): Promise<InventoryDataset> => {
  const appKey = import.meta.env.VITE_BUILD_BASE_APP_KEY;
  const clientId = import.meta.env.VITE_BUILD_BASE_CLIENT_ID;
  const regionId = import.meta.env.VITE_BUILD_BASE_REGION_ID;

  if (!appKey || !clientId || !regionId) {
    throw new Error('Missing BuildBase env values. Please set VITE_BUILD_BASE_APP_KEY, VITE_BUILD_BASE_CLIENT_ID, and VITE_BUILD_BASE_REGION_ID.');
  }

  const endpoint = `https://publicapi.mint.devbuildbase.com/api/Unit/GetPaperLeafQuickPossessionList?appKey=${encodeURIComponent(appKey)}&clientId=${encodeURIComponent(clientId)}&regionId=${encodeURIComponent(regionId)}`;

  const response = await fetch(endpoint);
  if (!response.ok) {
    throw new Error(`BuildBase request failed (${response.status})`);
  }

  const payload = (await response.json()) as BuildBaseResponse;
  const communityListings = payload.communityListings || [];

  const inventoryByCommunity: Record<string, InventoryItem[]> = {};

  for (const community of communityListings) {
    const communityName = community.subAreaWithSubAreaImages?.subAreaDetails?.name || community.communityName || 'Unknown Community';
    const communityId = slugify(communityName);

    const listings: InventoryItem[] = [];

    for (const possessionGroup of community.quickPossessionLists || []) {
      const possessionText = [possessionGroup.title, possessionGroup.subtitle].filter(Boolean).join(' - ');

      for (const listing of possessionGroup.listings || []) {
        const fullBath = Number(listing.bathroom || 0);
        const halfBath = Number(listing.halfBathroom || 0);
        const totalBath = fullBath + halfBath * 0.5;

        listings.push({
          id: listing.unitId || listing.externalID || `${communityId}-${listings.length + 1}`,
          status: mapStatus(listing.saleStatus),
          blockLot: listing.unitNo || '-',
          address: listing.address || '-',
          bed: Number(listing.bedroom || 0),
          bath: totalBath,
          garageType: listing.lU_GarageType_GarageType || 'Unknown',
          type: listing.houseType || 'Single Family',
          sqft: Number(listing.area || 0),
          price: formatCurrency(listing.listPrice),
          possession: possessionText || 'Not specified',
          model: (listing.model || '').split('-')[0]?.trim() || 'Unknown',
          builder: 'Rohit Homes',
          interior: 'N/A',
          sideEntry: 'N/A',
          landscaped: 'N/A',
        });
      }
    }

    inventoryByCommunity[communityId] = listings;
  }

  const communityMetaById = new Map(COMMUNITIES.map((item) => [item.id, item]));
  const communities: Community[] = Object.entries(inventoryByCommunity).map(([id, inventory], index) => {
    const existing = communityMetaById.get(id) || COMMUNITIES.find((c) => c.name.toLowerCase() === id.replace(/-/g, ' '));
    return {
      id,
      name: existing?.name || id.split('-').map((part) => part[0].toUpperCase() + part.slice(1)).join(' '),
      lat: existing?.lat || 53.5461 + index * 0.01,
      lng: existing?.lng || -113.4938 + index * 0.01,
      type: existing?.type || inferCommunityType(inventory),
      minPrice: existing?.minPrice,
      inventoryCount: inventory.length,
      soldCount: (SALES_DATA[id] || []).length,
      avgSoldPrice: existing?.avgSoldPrice || 'N/A',
      landmarks: existing?.landmarks,
    };
  });

  const dataset: InventoryDataset = {
    communities,
    inventoryByCommunity,
    salesByCommunity: SALES_DATA,
    source: 'buildbase',
    lastSyncAt: new Date().toISOString(),
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
  return dataset;
};

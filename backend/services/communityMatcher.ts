const COMMUNITY_INDEX: Array<{ id: string; name: string }> = [
  { id: 'keswick', name: 'Keswick' },
  { id: 'glenridding_heights', name: 'Glenridding Heights' },
  { id: 'glenridding_ravines', name: 'Glenridding Ravine' },
  { id: 'chapelle', name: 'Chapelle' },
  { id: 'stillwater', name: 'Stillwater' },
  { id: 'edgemont', name: 'Edgemont' },
  { id: 'woodhaven', name: 'Woodhaven' },
  { id: 'river_edge', name: 'River Edge' },
  { id: 'upland', name: 'Upland' },
  { id: 'rosenthal', name: 'Rosenthal' },
  { id: 'secord', name: 'Secord' },
  { id: 'kinglet', name: 'Kinglet Gardens' },
  { id: 'trumpeter', name: 'Trumpeter Area' },
  { id: 'starling', name: 'Starling' },
  { id: 'starling_south', name: 'Starling South' },
  { id: 'hawks_ridge', name: 'Hawks Ridge' },
  { id: 'alces', name: 'Alces' },
  { id: 'meltwater', name: 'Meltwater' },
  { id: 'mattson', name: 'Mattson' },
  { id: 'orchards', name: 'The Orchards At Ellerslie' },
  { id: 'walker', name: 'Walker' },
  { id: 'erin_ridge', name: 'Erin Ridge' },
  { id: 'nouveau', name: 'Nouveau' },
  { id: 'jensen_lakes', name: 'Jensen Lakes' },
  { id: 'cherot', name: 'Cherot' },
  { id: 'riverside', name: 'Riverside' },
  { id: 'cambrian', name: 'Cambrian' },
  { id: 'hearthstone', name: 'Hearthstone (Strathcona)' },
  { id: 'hillshire', name: 'Hillshire' },
  { id: 'saxony_glen', name: 'Saxony Glen' },
  { id: 'ridgecrest', name: 'Ridgecrest' },
  { id: 'belle_rive', name: 'Belle Rive' },
  { id: 'cavanagh', name: 'Cavanagh' },
  { id: 'michaels_park', name: 'Michaels Park' },
  { id: 'timberidge', name: 'Timberidge' }
];

const ALIAS_TO_ID: Record<string, string> = {
  'glenridding ravine duplexes': 'glenridding_ravines',
  'glenridding ravines': 'glenridding_ravines',
  'arbours of keswick': 'keswick',
  orchards: 'orchards',
  'the orchards at ellerslie': 'orchards',
  'kinglet gardens': 'kinglet',
  chappelle: 'chapelle',
  'woodhaven edgemont': 'woodhaven',
  'woodhaven in edgemont': 'woodhaven',
  hawksridge: 'hawks_ridge'
};

const normalizeCommunityToken = (value: string): string =>
  value
    .toLowerCase()
    .replace(/duplexes?/g, '')
    .replace(/\bthe\b/g, '')
    .replace(/\bat\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const resolveCommunityName = (rawName: string | null | undefined): string => {
  const normalized = normalizeCommunityToken(rawName ?? '');
  if (!normalized) return rawName?.trim() || 'Unknown Community';

  const aliasId = ALIAS_TO_ID[normalized];
  if (aliasId) {
    return COMMUNITY_INDEX.find((entry) => entry.id === aliasId)?.name ?? rawName!;
  }

  const exact = COMMUNITY_INDEX.find(
    (entry) => normalizeCommunityToken(entry.name) === normalized
  );
  if (exact) return exact.name;

  const partial = COMMUNITY_INDEX.find((entry) => {
    const token = normalizeCommunityToken(entry.name);
    return token.includes(normalized) || normalized.includes(token);
  });

  return partial?.name ?? (rawName?.trim() || 'Unknown Community');
};

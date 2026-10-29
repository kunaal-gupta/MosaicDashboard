import { COMMUNITY_LOCATIONS } from './backend/shared/communityLocations';

import { AgentProfile } from './types';
// @ts-ignore
import fallbackAgentImg from "@/assets/User.jpg";

export const AGENT_DATA = {
    name: "Guest User",
    title: "Licensed Realtor®",
    company: "ABC Realty Group",
    location: "Edmonton, AB",
    phone: "(xxx) xxx-xxxx",
    email: "john.smith@example.com",
    licenseNumber: "",
  imageUrl: fallbackAgentImg,
  companyBanner:

















































      ""
};


export const COMMUNITIES = COMMUNITY_LOCATIONS;

const normalizeCommunityToken = (value: string): string =>
  value
    .toLowerCase()
    .replace(/duplexes?/g, '')
    .replace(/\bthe\b/g, '')
    .replace(/\bat\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const COMMUNITY_ALIASES: Record<string, string> = {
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

export const resolveCommunityIdByName = (rawName: string): string | null => {
  const normalized = normalizeCommunityToken(rawName);
  if (!normalized) return null;

  if (COMMUNITY_ALIASES[normalized]) {
    return COMMUNITY_ALIASES[normalized];
  }

  const exact = COMMUNITIES.find(
    (community) => normalizeCommunityToken(community.name) === normalized
  );
  if (exact) return exact.id;

  const partial = COMMUNITIES.find((community) => {
    const token = normalizeCommunityToken(community.name);
    return token.includes(normalized) || normalized.includes(token);
  });

  return partial?.id ?? null;
};

export const resolveCommunityName = (rawName: string): string => {
  const id = resolveCommunityIdByName(rawName);
  return COMMUNITIES.find((community) => community.id === id)?.name ?? rawName;
};

export const COMMUNITY_CLUSTER_MAP: Record<string, string> = {
  keswick: 'Keswick',
  glenridding_heights: 'Glenridding',
  glenridding_ravines: 'Glenridding',
  chapelle: 'Glenridding',
  stillwater: 'Stillwater & Edgemont',
  edgemont: 'Stillwater & Edgemont',
  woodhaven: 'Stillwater & Edgemont',
  river_edge: 'Stillwater & Edgemont',
  upland: 'Stillwater & Edgemont',
  rosenthal: 'Rosenthal & Secord',
  secord: 'Rosenthal & Secord',
  kinglet: 'Kinglet',
  trumpeter: 'Kinglet',
  starling: 'Kinglet',
  starling_south: 'Kinglet',
  hawks_ridge: 'Kinglet',
  alces: 'Alces',
  meltwater: 'Alces',
  mattson: 'Mattson',
  orchards: 'Mattson',
  walker: 'Mattson',
  erin_ridge: 'St Albert North',
  nouveau: 'St Albert North',
  jensen_lakes: 'St Albert North',
  cherot: 'St Albert South',
  riverside: 'St Albert South',
  cambrian: 'Sherwood Park',
  hearthstone: 'Sherwood Park',
  hillshire: 'Sherwood Park',
  saxony_glen: 'Unclustered',
  ridgecrest: 'Unclustered',
  belle_rive: 'Unclustered',
  cavanagh: 'Mattson',
  michaels_park: 'Unclustered',
  timberidge: 'Unclustered'
};

export const getCommunityClusterName = (communityId: string): string =>
  COMMUNITY_CLUSTER_MAP[communityId] ?? 'Unclustered';


export const TERMS_TEXT = [
  "All deposits must be made electronically (Due on condition day).",
  "Buyers: 5% | Investors: 10%",
  "Possessions to be confirmed.",
  "GST Rebate may not apply.",
  "Prices may change without notice.",
  "Subject to availability."
];

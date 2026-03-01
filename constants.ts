
import { AgentProfile } from './types';
// @ts-ignore
import fallbackAgentImg from "@/assets/User.jpg";

export const AGENT_DATA = {
  name: "Agent",
  title: "Licensed Realtor",
  company: "No Company (Indenpendent)",
  location: "Edmonton, AB",
  phone: "",
  email: "",
  licenseNumber: "",
  imageUrl: fallbackAgentImg,
  companyBanner:

















































      ""
};


export const COMMUNITIES = [
    // Keswick
  { id: 'keswick', name: 'Keswick', lat: 53.4175, lng: -113.6451 },

    // Glenridding
  { id: 'glenridding_heights', name: 'Glenridding Heights', lat: 53.41908, lng: -113.60815 },
  { id: 'glenridding_ravines', name: 'Glenridding Ravine', lat: 53.414559182531264, lng:  -113.59779891972592},
  { id: 'saxony_glen', name: 'Saxony Glen', lat:53.4080416, lng: -113.6104274},
  { id: 'ridgecrest', name: 'Ridgecrest', lat: 53.408794, lng: -113.6081422 },

    // Stillwater & Edgemont
  { id: 'stillwater', name: 'Stillwater', lat: 53.4432475, lng: -113.7156972},
  { id: 'edgemont', name: 'Edgemont', lat: 53.4697416, lng: -113.6912295 },
  { id: 'river_edge', name: 'River Edge', lat: 53.45325567477872, lng: -113.6507174 },
  { id: 'upland', name: 'Upland', lat: 53.457976309263664, lng:  -113.65061 },

    //Rosenthal & Secord
  { id: 'rosenthal', name: 'Rosenthal', lat: 53.5163799, lng: -113.7168087},
  { id: 'secord', name: 'Secord', lat: 53.533265, lng: -113.7199664},

    // Kinglet
  { id: 'kinglet', name: 'Kinglet Gardens', lat: 53.5773786, lng: -113.7117375},
  { id: 'trumpeter', name: 'Trumpeter Area', lat: 53.5909028, lng:  -113.686902},
  { id: 'starling', name: 'Starling', lat: 53.5890511, lng:  -113.6784582},
  { id: 'hawksridge', name: 'Hawks Ridge', lat: 53.5884566, lng: -113.7117709},

    // Alces
  { id: 'alces', name: 'Alces', lat: 53.4332109, lng: -113.4080063},
  { id: 'meltwater', name: 'Meltwater', lat: 53.4151829, lng: -113.4264875},

    // Mattson
  { id: 'mattson', name: 'Mattson',  lat: 53.4031406, lng: -113.4407444 },
  { id: 'orchards', name: 'The Orchards At Ellerslie', lat: 53.4030811, lng:  -113.5000482},
  { id: 'walker', name: 'Walker', lat: 53.4176502, lng:-113.4407658},
  { id: 'cavanagh', name: 'Cavanagh', lat: 53.4095759, lng: -113.5265324 },

    // St Albert North
  { id: 'erin_ridge', name: 'Erin Ridge', lat: 53.6632577, lng: -113.6269312},
  { id: 'nouveau', name: 'Nouveau', lat: 53.658564253978035, lng: -113.66647975024786 },
  { id: 'jensen_lakes', name: 'Jensen Lakes', lat: 53.663020772419614, lng: -113.64290018540231},

    // St Albert South
  { id: 'cherot', name: 'Cherot', lat: 53.6235, lng: -113.6480},
  { id: 'riverside', name: 'Riverside', lat: 53.6326616, lng: -113.654556},

    //Sherwood Park
  { id: 'cambrian', name: 'Cambrian',  lat: 53.5785054, lng: -113.2693409},
  { id: 'hearthstone', name: 'Hearthstone (Strathcona)', lat: 53.5767414, lng: -113.2455754},
  { id: 'hillshire', name: 'Hillshire', lat: 53.5083338, lng: -113.2820571},


    // Additional communities
  { id: 'belle_rive', name: 'Belle Rive', lat: 53.6202701, lng: -113.5072414 },
  { id: 'michaels_park', name: 'Michaels Park', lat: 53.4800468, lng:-113.4608972 },
  { id: 'timberidge', name: 'Timberidge', lat: 53.4799733, lng:-113.6791326 },

];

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
  'kinglet gardens': 'kinglet'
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
  stillwater: 'Stillwater & Edgemont',
  edgemont: 'Stillwater & Edgemont',
  river_edge: 'Stillwater & Edgemont',
  upland: 'Stillwater & Edgemont',
  rosenthal: 'Rosenthal & Secord',
  secord: 'Rosenthal & Secord',
  kinglet: 'Kinglet',
  trumpeter: 'Kinglet',
  starling: 'Kinglet',
  hawksridge: 'Kinglet',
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
  edgemont_east: 'Stillwater & Edgemont',
  cavanagh: 'Unclustered',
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

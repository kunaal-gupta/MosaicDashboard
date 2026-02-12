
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
  companyBanner: ""
};


export const COMMUNITIES = [
    // Keswick
  { id: 'keswick', name: 'Keswick', lat: 53.4180, lng: -113.6350 },

    // Glenridding
  { id: 'glenridding_heights', name: 'Glenridding Heights', lat: 53.41908, lng: -113.60815 },
  { id: 'glenridding_ravines', name: 'Glenridding Ravine', lat: 53.414559182531264, lng:  -113.59779891972592},

    // Stillwater & Edgemont
  { id: 'stillwater', name: 'Stillwater', lat: 53.4560, lng: -113.6840 },
  { id: 'edgemont', name: 'Edgemont', lat: 53.4680, lng: -113.6780 },
  { id: 'river_edge', name: 'River Edge', lat: 53.45325567477872, lng: -113.64176934802416 },
  { id: 'upland', name: 'Upland', lat: 53.457976309263664, lng:  -113.66158135969329 },

    //Rosenthal & Secord
  { id: 'rosenthal', name: 'Rosenthal', lat: 53.52175685518349, lng: -113.70248123773926},
  { id: 'secord', name: 'Secord', lat: 53.52175685518349, lng: -113.70248123773926},

    // Kinglet
  { id: 'kinglet', name: 'Kinglet Gardens', lat: 53.5930, lng: -113.6600 },
  { id: 'trumpeter', name: 'Trumpeter Area', lat: 53.592224353300416, lng:  -113.67700933990034},
  { id: 'starling', name: 'Starling', lat: 53.59281944136622, lng:  -113.65772811544386},
  { id: 'hawksridge', name: 'Hawks Ridge', lat: 53.58955174826876, lng: -113.70514028140056},

    // Alces
  { id: 'alces', name: 'Alces', lat: 53.43040842211558, lng: -113.36418895067324},
  { id: 'meltwater', name: 'Meltwater', lat: 53.41589650243194, lng: -113.40163881023133},

    // Mattson
  { id: 'mattson', name: 'Mattson',  lat: 53.4000, lng: -113.3900 },
  { id: 'orchards', name: 'The Orchards At Ellerslie', lat: 53.40544462211189, lng:  -113.46510265331155},
  { id: 'walker', name: 'Walker', lat: 53.41796760734922, lng: -113.42876926595083},

    // St Albert North
  { id: 'erin_ridge', name: 'Erin Ridge', lat: 53.66396395477295, lng: -113.62370653557447},
  { id: 'nouveau', name: 'Nouveau', lat: 53.658564253978035, lng: -113.66647975024786 },
  { id: 'jensen_lakes', name: 'Jensen Lakes', lat: 53.663020772419614, lng: -113.64290018540231},

    // St Albert South
  { id: 'cherot', name: 'Cherot', lat: 53.6200, lng: -113.6200 },
  { id: 'riverside', name: 'Riverside', lat: 53.62810746437893, lng:  -113.65509441359397},

    //Sherwood Park
  { id: 'cambrian', name: 'Cambrian',  lat: 53.5650, lng: -113.310 },
  { id: 'hearthstone', name: 'Hearthstone (Strathcona)', lat: 53.5500, lng: -113.3000},
  { id: 'hillshire', name: 'Hillshire', lat: 53.50863997931679, lng: -113.2778191546992},

];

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
  hillshire: 'Sherwood Park'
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

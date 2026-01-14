
import { AgentProfile, Community, InventoryItem, SalesItem } from './types';
// @ts-ignore
import logo from "@/assets/George.jpg";


export const AGENT_DATA: AgentProfile = {
  name: "George Fahmy",
  title: "Broker, Team Lead - New Homes Division",
  brokerage: "Realty Group",
  location: "Edmonton, AB",
  phone: "587-905-0600",
  email: "newhomes@mozaicrealty.ca",
  licenseNumber: "R123456",
  imageUrl: logo
};

export const COMMUNITIES = [
  { id: 'keswick', name: 'Keswick', lat: 53.4180, lng: -113.6350 },
  { id: 'glenridding_heights', name: 'Glenridding Heights', lat: 53.41908, lng: -113.60815 },
  { id: 'glenridding_ravines', name: 'Glenridding Ravine', lat: 53.414559182531264, lng:  -113.59779891972592},
  { id: 'stillwater', name: 'Stillwater', lat: 53.4560, lng: -113.6840 },
  { id: 'edgemont', name: 'Edgemont', lat: 53.4680, lng: -113.6780 },
  { id: 'river_edge', name: 'River Edge', lat: 53.45325567477872, lng: -113.64176934802416 },
  { id: 'upland', name: 'Upland', lat: 53.457976309263664, lng:  -113.66158135969329 },
  { id: 'rosenthal', name: 'Rosenthal', lat: 53.52175685518349, lng: -113.70248123773926},
  { id: 'secord', name: 'Secord', lat: 53.52175685518349, lng: -113.70248123773926},
  { id: 'kinglet', name: 'Kinglet Gardens', lat: 53.5930, lng: -113.6600 },
  { id: 'trumpeter', name: 'Trumpeter Area', lat: 53.592224353300416, lng:  -113.67700933990034},
  { id: 'starling', name: 'Starling', lat: 53.59281944136622, lng:  -113.65772811544386},
  { id: 'hawksridge', name: 'Hawks Ridge', lat: 53.58955174826876, lng: -113.70514028140056},
  { id: 'alces', name: 'Alces', lat: 53.43040842211558, lng: -113.36418895067324},
  { id: 'meltwater', name: 'Meltwater', lat: 53.41589650243194, lng: -113.40163881023133},
  { id: 'mattson', name: 'Mattson',  lat: 53.4000, lng: -113.3900 },
  { id: 'cherot', name: 'Cherot', lat: 53.6200, lng: -113.6200 },
  { id: 'riverside', name: 'Riverside', lat: 53.62810746437893, lng:  -113.65509441359397},
  { id: 'cambrian', name: 'Cambrian',  lat: 53.5650, lng: -113.310 },
  { id: 'hearthstone', name: 'Hearthstone (Strathcona)', lat: 53.5500, lng: -113.3000},
  { id: 'jensen_lakes', name: 'Jensen Lakes', lat: 53.663020772419614, lng: -113.64290018540231},
  { id: 'orchards', name: 'The Orchards At Ellerslie', lat: 53.40544462211189, lng:  -113.46510265331155},
  { id: 'walker', name: 'Walker', lat: 53.41796760734922, lng: -113.42876926595083},
  { id: 'erin_ridge', name: 'Erin Ridge', lat: 53.66396395477295, lng: -113.62370653557447},
  { id: 'nouveau', name: 'Nouveau', lat: 53.658564253978035, lng: -113.66647975024786 },
  { id: 'hillshire', name: 'Hillshire', lat: 53.50863997931679, lng: -113.2778191546992},

];


export const SALES_DATA: Record<string, SalesItem[]> = {
  cherot: [
    { id: 's1', community: 'Cherot', address: '3617 5A Avenue', listPrice: '$649,900', soldPrice: '$620,000', dom: 267, beds: 4, baths: '3', sqft: 2087, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 's2', community: 'Cherot', address: '460 29 Street', listPrice: '$499,900', soldPrice: '$490,000', dom: 49, beds: 3, baths: '2.1', sqft: 1642, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
  ],
  cambrian: [
    { id: 's3', community: 'Cambrian', address: '112 29 Street', listPrice: '$769,000', soldPrice: '$745,000', dom: 54, beds: 4, baths: '4', sqft: 2241, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
    { id: 's4', community: 'Cambrian', address: '131 61 Street', listPrice: '$449,900', soldPrice: '$445,000', dom: 36, beds: 3, baths: '2.1', sqft: 1431, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
  ],
  keswick: [
     { id: 's5', community: 'Keswick', address: '5155 1A Avenue', listPrice: '$484,900', soldPrice: '$470,000', dom: 67, beds: 3, baths: '2.1', sqft: 1622, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Partly Finished', separateEntrance: 'No', denLevel: 'Main' },
  ]
};

// export const COMMUNITIES: Community[] = RAW_COMMUNITIES.map(c => {
//   const sales = SALES_DATA[c.id] || [];
//   const avgPriceValue = sales.length
//     ? Math.round(sales.reduce((sum, item) => sum + (parseInt(item.soldPrice.replace(/[^0-9]/g, '')) || 0), 0) / sales.length)
//     : 0;
//
//   return {
//     ...c,
//     soldCount: sales.length,
//     avgSoldPrice: avgPriceValue ? `$${(avgPriceValue / 1000).toFixed(0)}k` : 'N/A',
//   };
// });

export const TERMS_TEXT = [
  "All deposits must be made electronically (Due on condition day).",
  "Buyers: 5% | Investors: 10%",
  "Possessions to be confirmed.",
  "GST Rebate may not apply.",
  "Prices may change without notice.",
  "Subject to availability."
];


import { AgentProfile, Community, InventoryItem, SalesItem } from './types';


export const AGENT_DATA: AgentProfile = {
  name: "George Fahmy",
  title: "Broker, Team Lead - New Homes Division",
  brokerage: "Realty Group",
  location: "Edmonton, AB",
  phone: "587-905-0600",
  email: "newhomes@mozaicrealty.ca",
  licenseNumber: "R123456",
  imageUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80" 
};

export const COMMUNITIES = [
  { id: 'cherot', name: 'Cherot', lat: 53.6200, lng: -113.6200 },
  { id: 'copperhaven', name: 'Copperhaven', lat: 53.5350, lng: -113.9180 },
  { id: 'kinglet', name: 'Kinglet Gardens', lat: 53.5930, lng: -113.6600 },
  { id: 'edgemont', name: 'Edgemont', lat: 53.4680, lng: -113.6780 },
  { id: 'stillwater', name: 'Stillwater', lat: 53.4560, lng: -113.6840 },
  { id: 'keswick', name: 'Keswick', lat: 53.4180, lng: -113.6350 },
  { id: 'glenridding', name: 'Glenridding Ravine', lat: 53.4080, lng: -113.6200 },
  { id: 'elan', name: 'Elan', lat: 53.3550, lng: -113.4300 },
  { id: 'mattson', name: 'Mattson', lat: 53.4000, lng: -113.3900 },
  { id: 'cambrian', name: 'Cambrian', lat: 53.5650, lng: -113.3100 },
  { id: 'hearthstone', name: 'Hearthstone', lat: 53.5500, lng: -113.3000 },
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

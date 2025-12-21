
import { AgentProfile, Community, InventoryItem, SalesItem } from './types';

export const AGENT_DATA: AgentProfile = {
  name: "George Fahmy",
  title: "Broker, Team Lead - New Homes Division",
  brokerage: "Mozaic Realty Group",
  location: "Edmonton, AB",
  phone: "587-905-0600",
  email: "newhomes@mozaicrealty.ca",
  licenseNumber: "R123456",
  imageUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80" 
};

const RAW_COMMUNITIES: Omit<Community, 'soldCount' | 'avgSoldPrice'>[] = [
  { id: 'charlesworth', name: 'Charlesworth', inventoryCount: 5, lat: 53.4150, lng: -113.4000, type: 'Single Family', minPrice: '$440k' },
  { id: 'alces', name: 'Alces', inventoryCount: 4, lat: 53.4200, lng: -113.3800, type: 'Single Family', minPrice: '$499k' },
  { id: 'aster', name: 'Aster', inventoryCount: 8, lat: 53.4300, lng: -113.3700, type: 'Single Family', minPrice: '$470k' },
  { id: 'mattson', name: 'Mattson', inventoryCount: 2, lat: 53.4000, lng: -113.3900, type: 'Single Family', minPrice: '$480k' },
  { id: 'keswick', name: 'Keswick', inventoryCount: 29, lat: 53.4180, lng: -113.6350, type: 'Estate', minPrice: '$700k' },
  { id: 'glenridding', name: 'Glenridding Ravine', inventoryCount: 11, lat: 53.4080, lng: -113.6200, type: 'Single Family', minPrice: '$500k' },
  { id: 'cherot', name: 'Cherot', inventoryCount: 3, lat: 53.6200, lng: -113.6200, type: 'Estate', minPrice: '$650k' },
  { id: 'edgemont', name: 'Edgemont', inventoryCount: 9, lat: 53.4680, lng: -113.6780, type: 'Townhouse', minPrice: '$350k' },
  { id: 'cambrian', name: 'Cambrian', inventoryCount: 13, lat: 53.5650, lng: -113.3100, type: 'Single Family', minPrice: '$460k' },
  { id: 'elan', name: 'Elan', inventoryCount: 7, lat: 53.3550, lng: -113.4300, type: 'Duplex', minPrice: '$410k' },
];

export const SALES_DATA: Record<string, SalesItem[]> = {
  charlesworth: [
    { id: 'c1', community: 'Charlesworth', address: '3617 5A Avenue', listPrice: '$649,900', soldPrice: '$620,000', dom: 267, beds: 4, baths: '3', sqft: 2087, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'c2', community: 'Charlesworth', address: '131 61 Street', listPrice: '$449,900', soldPrice: '$445,000', dom: 36, beds: 3, baths: '2.1', sqft: 1430, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'c3', community: 'Charlesworth', address: '5155 1A Avenue', listPrice: '$484,900', soldPrice: '$470,000', dom: 67, beds: 3, baths: '2.1', sqft: 1621, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Partly Finished', separateEntrance: 'No', denLevel: 'Main' },
    { id: 'c4', community: 'Charlesworth', address: '211 55 Street', listPrice: '$518,900', soldPrice: '$505,000', dom: 41, beds: 3, baths: '2.1', sqft: 1737, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: '' },
  ],
  alces: [
    { id: 'a1', community: 'Alces', address: '460 29 Street', listPrice: '$499,900', soldPrice: '$490,000', dom: 49, beds: 3, baths: '2.1', sqft: 1642, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'a2', community: 'Alces', address: '112 29 Street', listPrice: '$769,000', soldPrice: '$745,000', dom: 54, beds: 4, baths: '4', sqft: 2240, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'a3', community: 'Alces', address: '104 29 Street', listPrice: '$829,000', soldPrice: '$818,000', dom: 33, beds: 5, baths: '4', sqft: 2723, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
  ],
  aster: [
    { id: 'as1', community: 'Aster', address: '1233 16A Avenue', listPrice: '$629,997', soldPrice: '$629,998', dom: 112, beds: 4, baths: '2.1', sqft: 2242, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'as2', community: 'Aster', address: '1213 11 Avenue', listPrice: '$799,900', soldPrice: '$795,000', dom: 48, beds: 5, baths: '4', sqft: 2344, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
  ],
  mattson: [
    { id: 'm1', community: 'Mattson', address: '6438 28 Avenue', listPrice: '$649,900', soldPrice: '$630,000', dom: 25, beds: 4, baths: '3', sqft: 2198, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
  ],
  keswick: [
    { id: 'k1', community: 'Keswick', address: '123 Keswick Way', listPrice: '$750,000', soldPrice: '$740,000', dom: 22, beds: 4, baths: '3.5', sqft: 2450, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
  ],
  elan: [
    { id: 'e1', community: 'Elan', address: '45 Beaumont Dr', listPrice: '$420,000', soldPrice: '$415,000', dom: 15, beds: 3, baths: '2.5', sqft: 1550, buildingType: 'Duplex', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: '' },
  ]
};

export const INVENTORY_DATA: Record<string, InventoryItem[]> = {
  cambrian: [
    { id: 'inv1', status: 'Available', blockLot: '14-73', address: '577 Corral Circle', builder: 'Rohit Communities', model: 'Landon', interior: 'Modern', type: 'Duplex', sqft: 1565, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Attached', price: '$483,700', possession: '4-6 Months' },
  ],
  charlesworth: [
    { id: 'inv2', status: 'Available', blockLot: '12-44', address: '3650 5 Avenue', builder: 'Bedrock Homes', model: 'Callie', interior: 'Contemporary', type: 'Single Family', sqft: 1650, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Attached', price: '$510,000', possession: 'Immediate' },
  ]
};

export const COMMUNITIES: Community[] = RAW_COMMUNITIES.map(c => {
  const inventory = INVENTORY_DATA[c.id] || [];
  const sales = SALES_DATA[c.id] || [];
  const avgPriceValue = sales.length 
    ? Math.round(sales.reduce((sum, item) => sum + (parseInt(item.soldPrice.replace(/[^0-9]/g, '')) || 0), 0) / sales.length)
    : 0;

  return {
    ...c,
    inventoryCount: inventory.length,
    soldCount: sales.length,
    avgSoldPrice: avgPriceValue ? `$${(avgPriceValue / 1000).toFixed(0)}k` : 'N/A'
  };
});

export const TERMS_TEXT = [
  "All deposits must be made electronically (Due on condition day).",
  "Buyers: 5% | Investors: 10%",
  "Possessions to be confirmed.",
  "GST Rebate may not apply.",
  "Prices may change without notice.",
  "Subject to availability."
];

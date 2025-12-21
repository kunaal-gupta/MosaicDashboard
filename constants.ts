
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

// Comprehensive Regional Mapping for all Clusters
export const REGION_MAPPING: Record<string, string> = {
    // South West Edmonton
    'Chappelle Area': 'South West Edmonton',
    'Glenridding Ravine': 'South West Edmonton',
    'Glenridding Heights': 'South West Edmonton',
    'Keswick Area': 'South West Edmonton',
    'Keswick': 'South West Edmonton',
    
    // South East Edmonton
    'Charlesworth': 'South East Edmonton',
    'Alces': 'South East Edmonton',
    'Aster': 'South East Edmonton',
    'Mattson': 'South East Edmonton',
    
    // Beaumont
    'Elan': 'Beaumont',
    'Ruisseau': 'Beaumont',
    'Forest Heights (Beaumont)': 'Beaumont',
    'Azur': 'Beaumont',
    'Le Reve': 'Beaumont',
    'Dansereau Meadows': 'Beaumont',
    'Place Chaleureuse': 'Beaumont',
    'Triomphe Estates': 'Beaumont',
    'Lakeview (Leduc County)': 'Beaumont',
    'Eaglemont Heights': 'Beaumont',
    'Coloniale Estates (Beaumont)': 'Beaumont',
    'Lakeview North': 'Beaumont',
    'Montrose Estates': 'Beaumont',
    'Montalet': 'Beaumont',
    
    // West Edmonton
    'Stillwater': 'West Edmonton',
    'The Uplands': 'West Edmonton',
    'Edgemont (Edmonton)': 'West Edmonton',
    'River\'s Edge': 'West Edmonton',
    
    // Sherwood Park
    'Aspen Trails': 'Sherwood Park',
    'Hearthstone (Strathcona)': 'Sherwood Park',
    'Cambrian': 'Sherwood Park',
    'Summerwood': 'Sherwood Park'
};

const RAW_COMMUNITIES: Omit<Community, 'soldCount' | 'avgSoldPrice'>[] = [
  // --- South East Cluster ---
  { id: 'charlesworth', name: 'Charlesworth', inventoryCount: 5, lat: 53.4150, lng: -113.4000, type: 'Single Family', minPrice: '$440k' },
  { id: 'alces', name: 'Alces', inventoryCount: 4, lat: 53.4200, lng: -113.3800, type: 'Single Family', minPrice: '$499k' },
  { id: 'aster', name: 'Aster', inventoryCount: 8, lat: 53.4300, lng: -113.3700, type: 'Single Family', minPrice: '$470k' },
  { id: 'mattson', name: 'Mattson', inventoryCount: 2, lat: 53.4000, lng: -113.3900, type: 'Single Family', minPrice: '$480k' },
  
  // --- South West Cluster ---
  { id: 'chappelle_area', name: 'Chappelle Area', inventoryCount: 4, lat: 53.3950, lng: -113.5850, type: 'Townhouse', minPrice: '$307k' },
  { id: 'glenridding_ravine', name: 'Glenridding Ravine', inventoryCount: 11, lat: 53.4080, lng: -113.6200, type: 'Single Family', minPrice: '$500k' },
  { id: 'glenridding_heights', name: 'Glenridding Heights', inventoryCount: 6, lat: 53.4180, lng: -113.6150, type: 'Townhouse', minPrice: '$380k' },
  { id: 'keswick_area', name: 'Keswick Area', inventoryCount: 2, lat: 53.4220, lng: -113.6350, type: 'Estate', minPrice: '$700k' },
  { id: 'keswick', name: 'Keswick', inventoryCount: 29, lat: 53.4180, lng: -113.6350, type: 'Estate', minPrice: '$700k' },
  
  // --- Beaumont Cluster ---
  { id: 'elan', name: 'Elan', inventoryCount: 7, lat: 53.3550, lng: -113.4300, type: 'Duplex', minPrice: '$410k' },
  { id: 'ruisseau', name: 'Ruisseau', inventoryCount: 0, lat: 53.3580, lng: -113.4200, type: 'Single Family' },
  { id: 'forest_heights', name: 'Forest Heights (Beaumont)', inventoryCount: 0, lat: 53.3600, lng: -113.4100, type: 'Single Family' },
  { id: 'azur', name: 'Azur', inventoryCount: 0, lat: 53.3520, lng: -113.4150, type: 'Estate' },
  { id: 'le_reve', name: 'Le Reve', inventoryCount: 0, lat: 53.3650, lng: -113.4050, type: 'Single Family' },
  { id: 'dansereau', name: 'Dansereau Meadows', inventoryCount: 0, lat: 53.3700, lng: -113.4250, type: 'Single Family' },
  { id: 'place_chaleureuse', name: 'Place Chaleureuse', inventoryCount: 0, lat: 53.3450, lng: -113.4100, type: 'Estate' },
  { id: 'triomphe', name: 'Triomphe Estates', inventoryCount: 0, lat: 53.3500, lng: -113.4000, type: 'Single Family' },
  { id: 'lakeview_county', name: 'Lakeview (Leduc County)', inventoryCount: 0, lat: 53.3300, lng: -113.4400, type: 'Estate' },
  { id: 'eaglemont', name: 'Eaglemont Heights', inventoryCount: 0, lat: 53.3620, lng: -113.3950, type: 'Single Family' },
  { id: 'coloniale', name: 'Coloniale Estates (Beaumont)', inventoryCount: 0, lat: 53.3550, lng: -113.3850, type: 'Estate' },
  { id: 'lakeview_north', name: 'Lakeview North', inventoryCount: 0, lat: 53.3350, lng: -113.4350, type: 'Single Family' },
  { id: 'montrose', name: 'Montrose Estates', inventoryCount: 0, lat: 53.3680, lng: -113.3880, type: 'Single Family' },
  { id: 'montalet', name: 'Montalet', inventoryCount: 0, lat: 53.3720, lng: -113.3980, type: 'Single Family' },

  // --- West Cluster ---
  { id: 'stillwater', name: 'Stillwater', inventoryCount: 3, lat: 53.4500, lng: -113.7000, type: 'Single Family', minPrice: '$480k' },
  { id: 'the_uplands', name: 'The Uplands', inventoryCount: 0, lat: 53.4600, lng: -113.7100, type: 'Single Family' },
  { id: 'edgemont', name: 'Edgemont (Edmonton)', inventoryCount: 9, lat: 53.4680, lng: -113.6780, type: 'Townhouse', minPrice: '$350k' },
  { id: 'rivers_edge', name: 'River\'s Edge', inventoryCount: 0, lat: 53.4750, lng: -113.7200, type: 'Estate' },

  // --- Sherwood Park Cluster ---
  { id: 'aspen_trails', name: 'Aspen Trails', inventoryCount: 0, lat: 53.5500, lng: -113.2800, type: 'Single Family' },
  { id: 'hearthstone', name: 'Hearthstone (Strathcona)', inventoryCount: 4, lat: 53.5400, lng: -113.3000, type: 'Single Family', minPrice: '$470k' },
  { id: 'cambrian', name: 'Cambrian', inventoryCount: 13, lat: 53.5650, lng: -113.3100, type: 'Single Family', minPrice: '$460k' },
  { id: 'summerwood', name: 'Summerwood', inventoryCount: 0, lat: 53.5580, lng: -113.2700, type: 'Townhouse' },
];

export const SALES_DATA: Record<string, SalesItem[]> = {
  // SE Records
  charlesworth: [
    { id: 'se-cw-1', community: 'Charlesworth', address: '3617 5A Avenue', listPrice: '$649,900', soldPrice: '$620,000', dom: 267, beds: 4, baths: '3', sqft: 2087, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'se-cw-2', community: 'Charlesworth', address: '131 61 Street', listPrice: '$449,900', soldPrice: '$445,000', dom: 36, beds: 3, baths: '2.1', sqft: 1431, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'se-cw-3', community: 'Charlesworth', address: '5155 1A Avenue', listPrice: '$484,900', soldPrice: '$470,000', dom: 67, beds: 3, baths: '2.1', sqft: 1622, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Partly Finished', separateEntrance: 'No', denLevel: 'Main' },
  ],
  alces: [
    { id: 'se-al-1', community: 'Alces', address: '460 29 Street', listPrice: '$499,900', soldPrice: '$490,000', dom: 49, beds: 3, baths: '2.1', sqft: 1642, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'se-al-2', community: 'Alces', address: '112 29 Street', listPrice: '$769,000', soldPrice: '$745,000', dom: 54, beds: 4, baths: '4', sqft: 2241, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
  ],
  // SW Records
  chappelle_area: [
    { id: 'sw-ch-1', community: 'Chappelle Area', address: '422 CHAPPELLE Drive', listPrice: '$399,900', soldPrice: '$390,000', dom: 42, beds: 3, baths: '2.1', sqft: 1442, buildingType: 'Townhouse', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: 'Upper Level(s)' },
    { id: 'sw-ch-2', community: 'Chappelle Area', address: '173 2905 141 Street', listPrice: '$321,000', soldPrice: '$320,000', dom: 23, beds: 2, baths: '2.1', sqft: 1152, buildingType: 'Townhouse (Condo)', style: '2 Storey', basement: 'Partly Finished', separateEntrance: '', denLevel: '' },
  ],
  glenridding_ravine: [
    { id: 'sw-gr-1', community: 'Glenridding Ravine', address: '31 16231 19 Avenue', listPrice: '$279,900', soldPrice: '$257,000', dom: 37, beds: 1, baths: '1', sqft: 609, buildingType: 'Townhouse (Condo)', style: 'Apartment', basement: 'No Basement', separateEntrance: 'No', denLevel: 'Main' },
    { id: 'sw-gr-2', community: 'Glenridding Ravine', address: '1536 157 Street', listPrice: '$399,000', soldPrice: '$399,900', dom: 18, beds: 3, baths: '2.1', sqft: 1460, buildingType: 'Townhouse', style: '3 Storey', basement: 'No Basement', separateEntrance: '', denLevel: '' },
  ],
  glenridding_heights: [
    { id: 'sw-gh-1', community: 'Glenridding Heights', address: '2254 GLENRIDDING Boulevard', listPrice: '$430,000', soldPrice: '$425,000', dom: 28, beds: 3, baths: '2.1', sqft: 1446, buildingType: 'Townhouse', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'sw-gh-2', community: 'Glenridding Heights', address: '48 1010 RABBIT HILL Road', listPrice: '$419,800', soldPrice: '$399,500', dom: 27, beds: 3, baths: '2.1', sqft: 1625, buildingType: 'Townhouse (Condo)', style: '3 Storey', basement: 'No Basement', separateEntrance: '', denLevel: 'Lower Level(s)' },
  ],
  keswick_area: [
    { id: 'sw-ka-1', community: 'Keswick Area', address: '7808 KORULUK Link', listPrice: '$419,900', soldPrice: '$399,900', dom: 27, beds: 3, baths: '2.1', sqft: 1514, buildingType: 'Townhouse', style: '3 Storey', basement: 'No Basement', separateEntrance: 'No', denLevel: 'Lower Level(s)' },
    { id: 'sw-ka-2', community: 'Keswick Area', address: '1713 KEENE Crescent', listPrice: '$439,000', soldPrice: '$420,000', dom: 50, beds: 2, baths: '2.1', sqft: 1395, buildingType: 'Townhouse (Condo)', style: '3 Storey', basement: 'Fully Finished', separateEntrance: '', denLevel: '' },
  ],
  keswick: [
    { id: 'sw-k-1', community: 'Keswick', address: '3106 KESWICK Way', listPrice: '$509,900', soldPrice: '$497,500', dom: 81, beds: 2, baths: '3.1', sqft: 1720, buildingType: 'Half Duplex', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'No', denLevel: 'Upper Level(s)' },
    { id: 'sw-k-3', community: 'Keswick', address: '8230 Kiriak Loop', listPrice: '$499,888', soldPrice: '$503,000', dom: 98, beds: 3, baths: '2.1', sqft: 1581, buildingType: 'Half Duplex', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
  ],
  elan: [
    { id: 'b-1', community: 'Elan', address: '45 Beaumont St', listPrice: '$420,000', soldPrice: '$415,000', dom: 12, beds: 3, baths: '2.5', sqft: 1550, buildingType: 'Duplex', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: '' },
  ]
};

export const INVENTORY_DATA: Record<string, InventoryItem[]> = {
  cambrian: [
    { id: 'inv1', status: 'Available', blockLot: '14-73', address: '577 Corral Circle', builder: 'Rohit Communities', model: 'Landon', interior: 'Modern', type: 'Duplex', sqft: 1565, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Attached', price: '$483,700', possession: '4-6 Months' },
  ],
  charlesworth: [
    { id: 'inv2', status: 'Available', blockLot: '12-44', address: '3650 5 Avenue', builder: 'Bedrock Homes', model: 'Callie', interior: 'Contemporary', type: 'Single Family', sqft: 1650, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Attached', price: '$510,000', possession: 'Immediate' },
  ],
  chappelle_area: [
    { id: 'inv-ch-1', status: 'Available', blockLot: '10-22', address: '422 CHAPPELLE Drive', builder: 'Bedrock Homes', model: 'Callie', interior: 'Modern', type: 'Townhouse', sqft: 1442, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'Yes', garageType: 'Double Attached', price: '$399,900', possession: 'Immediate' },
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

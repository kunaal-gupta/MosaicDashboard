
import { AgentProfile, Community, InventoryItem, Landmark, ModelPropertyDefault, SalesItem } from './types';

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

const generateLandmarks = (lat: number, lng: number, idPrefix: string): Landmark[] => {
  return [
    { id: `${idPrefix}-s1`, name: 'Local High School', type: 'School', lat: lat + 0.004, lng: lng + 0.005, distance: '2 min drive' },
    { id: `${idPrefix}-h1`, name: 'Community Hospital', type: 'Hospital', lat: lat - 0.006, lng: lng - 0.004, distance: '5 min drive' },
    { id: `${idPrefix}-m1`, name: 'City Market Centre', type: 'Shopping', lat: lat + 0.003, lng: lng - 0.008, distance: '3 min drive' },
    { id: `${idPrefix}-p1`, name: 'Riverside Park', type: 'Park', lat: lat - 0.003, lng: lng + 0.007, distance: '4 min walk' },
    { id: `${idPrefix}-f1`, name: 'The Bistro', type: 'Food', lat: lat + 0.001, lng: lng + 0.009, distance: '6 min walk' }
  ];
};

const RAW_COMMUNITIES: Omit<Community, 'landmarks' | 'soldCount' | 'avgSoldPrice'>[] = [
  { id: 'cherot', name: 'Cherot', inventoryCount: 3, lat: 53.6200, lng: -113.6200, type: 'Estate', minPrice: '$650k' },
  { id: 'copperhaven', name: 'Copperhaven', inventoryCount: 9, lat: 53.5350, lng: -113.9180, type: 'Single Family', minPrice: '$450k' },
  { id: 'kinglet', name: 'Kinglet Gardens', inventoryCount: 13, lat: 53.5930, lng: -113.6600, type: 'Duplex', minPrice: '$400k' },
  { id: 'edgemont', name: 'Edgemont', inventoryCount: 9, lat: 53.4680, lng: -113.6780, type: 'Townhouse', minPrice: '$350k' },
  { id: 'stillwater', name: 'Stillwater', inventoryCount: 10, lat: 53.4560, lng: -113.6840, type: 'Single Family', minPrice: '$420k' },
  { id: 'keswick', name: 'Keswick', inventoryCount: 29, lat: 53.4180, lng: -113.6350, type: 'Estate', minPrice: '$700k' },
  { id: 'glenridding', name: 'Glenridding Ravine', inventoryCount: 11, lat: 53.4080, lng: -113.6200, type: 'Single Family', minPrice: '$500k' },
  { id: 'elan', name: 'Elan', inventoryCount: 7, lat: 53.3550, lng: -113.4300, type: 'Duplex', minPrice: '$410k' },
  { id: 'mattson', name: 'Mattson', inventoryCount: 2, lat: 53.4000, lng: -113.3900, type: 'Single Family', minPrice: '$480k' },
  { id: 'cambrian', name: 'Cambrian', inventoryCount: 13, lat: 53.5650, lng: -113.3100, type: 'Single Family', minPrice: '$460k' },
  { id: 'hearthstone', name: 'Hearthstone', inventoryCount: 12, lat: 53.5500, lng: -113.3000, type: 'Townhouse', minPrice: '$375k' },
];

export const SALES_DATA: Record<string, SalesItem[]> = {
  cherot: [
    { id: 's1', model: 'Landon', community: 'Cherot', address: '3617 5A Avenue', listPrice: '$649,900', soldPrice: '$620,000', dom: 267, beds: 4, baths: '3', sqft: 2087, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 's2', model: 'Willow', community: 'Cherot', address: '460 29 Street', listPrice: '$499,900', soldPrice: '$490,000', dom: 49, beds: 3, baths: '2.1', sqft: 1642, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
  ],
  cambrian: [
    { id: 's3', model: 'Sydney', community: 'Cambrian', address: '112 29 Street', listPrice: '$769,000', soldPrice: '$745,000', dom: 54, beds: 4, baths: '4', sqft: 2241, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
    { id: 's4', model: 'Hudson', community: 'Cambrian', address: '131 61 Street', listPrice: '$449,900', soldPrice: '$445,000', dom: 36, beds: 3, baths: '2.1', sqft: 1431, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
  ],
  keswick: [
     { id: 's5', model: 'Maison', community: 'Keswick', address: '5155 1A Avenue', listPrice: '$484,900', soldPrice: '$470,000', dom: 67, beds: 3, baths: '2.1', sqft: 1622, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Partly Finished', separateEntrance: 'No', denLevel: 'Main' },
  ]
};

export const INVENTORY_DATA: Record<string, InventoryItem[]> = {
  cambrian: [
    { id: 'c1', status: 'Pending', blockLot: '14-73', address: '577 Corral Circle', builder: 'Rohit Communities', model: 'Landon', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1565, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Attached', price: '$483,700.00', possession: '4-6 Months' },
    { id: 'c2', status: 'Pending', blockLot: '09-55', address: '657 Cambrian Blvd', builder: 'Rohit Communities', model: 'Talo', interior: 'Neoclassical Revival', type: 'Townhouse', sqft: 1457, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$447,400.00', possession: '4-6 Months' },
    { id: 'c3', status: 'Pending', blockLot: '09-53', address: '649 Cambrian Blvd', builder: 'Rohit Communities', model: 'Talo', interior: 'Haute Contemporary', type: 'Townhouse', sqft: 1457, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$447,400.00', possession: '4-6 Months' },
    { id: 'c4', status: 'Pending', blockLot: '12-52', address: '125 Calvinia Link', builder: 'Victory Homes', model: 'Luminoso', interior: 'Neoclassical Revival', type: 'Single Family Architect', sqft: 2292, bed: 3, bath: 3, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Single Family', price: '$649,900.00', possession: '7-9 Months' },
    { id: 'c5', status: 'Pending', blockLot: '09-23', address: '128 Catria Point', builder: 'Rohit Communities', model: 'Landon', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1565, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Attached', price: '$479,900.00', possession: '6-8 Months' },
    { id: 'c6', status: 'Available', blockLot: '09-26', address: '116 Catria Point', builder: 'Rohit Communities', model: 'Landon', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1565, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Attached', price: '$483,700.00', possession: '2-4 Months' },
    { id: 'c7', status: 'Available', blockLot: '09-25', address: '120 Catria Point', builder: 'Rohit Communities', model: 'Talo', interior: 'Ethereal Zen', type: 'Duplex/SEMI', sqft: 1457, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$458,700.00', possession: '2-4 Months' },
    { id: 'c8', status: 'Available', blockLot: '09-22', address: '132 Catria Point', builder: 'Rohit Communities', model: 'Landon', interior: 'Haute Contemporary', type: 'Duplex/SEMI', sqft: 1565, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Attached', price: '$479,900.00', possession: '6-8 Months' },
    { id: 'c9', status: 'Available', blockLot: '09-54', address: '653 Cambrian Blvd', builder: 'Rohit Communities', model: 'Talo', interior: 'Ethereal Zen', type: 'Townhouse', sqft: 1448, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$424,900.00', possession: '4-6 Months' },
    { id: 'c10', status: 'Available', blockLot: '14-74', address: '573 Corral Circle', builder: 'Rohit Communities', model: 'Talo', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1448, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$458,700.00', possession: '4-6 Months' },
    { id: 'c11', status: 'Available', blockLot: '09-24', address: '124 Catria Point', builder: 'Rohit Communities', model: 'Talo', interior: 'Haute Contemporary', type: 'Duplex/SEMI', sqft: 1457, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$454,900.00', possession: '6-8 Months' },
    { id: 'c12', status: 'Available', blockLot: '09-21', address: '136 Catria Point', builder: 'Rohit Communities', model: 'Talo', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1457, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$454,900.00', possession: '6-8 Months' },
    { id: 'c13', status: 'Available', blockLot: '09-20', address: '140 Catria Point', builder: 'Rohit Communities', model: 'Talo', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1457, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$454,900.00', possession: '7-9 Months' },
  ],
  cherot: [
    { id: 'ch1', status: 'Pending', blockLot: '01-86', address: '31 Chartres Close', builder: 'Lincolnberg', model: 'Dallas', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1664, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Attached', price: '$503,700.00', possession: 'Immediate' },
    { id: 'ch2', status: 'Available', blockLot: '01-90', address: '39 Chartres Close', builder: 'Lincolnberg', model: 'Dallas', interior: 'Haute Contemporary', type: 'Duplex/SEMI', sqft: 1664, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Attached', price: '$497,500.00', possession: 'Immediate' },
    { id: 'ch3', status: 'Available', blockLot: '01-87', address: '33 Chartres Close', builder: 'Lincolnberg', model: 'Dallas', interior: 'Haute Contemporary', type: 'Duplex/SEMI', sqft: 1664, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Attached', price: '$497,500.00', possession: 'Immediate' },
  ],
  copperhaven: [
    { id: 'co1', status: 'Pending', blockLot: '06-25', address: '7 Cobblestone Gate', builder: 'Daytona Homes', model: 'Talo', interior: 'Ethereal Zen', type: 'Duplex/SEMI', sqft: 1457, bed: 3, bath: 2, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$399,900.00', possession: 'Immediate' },
    { id: 'co2', status: 'Available', blockLot: '06-26', address: '9 Cobblestone Gate', builder: 'Daytona Homes', model: 'Talo', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1457, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$414,900.00', possession: '7-9 Month' },
    { id: 'co3', status: 'Available', blockLot: '08-02', address: '4 Cobblestone Gate', builder: 'Daytona Homes', model: 'Willow', interior: 'Ethereal Zen', type: 'Detached House', sqft: 1868, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'No', garageType: 'Double Attached', price: '$524,900.00', possession: 'Immediate' },
    { id: 'co4', status: 'Available', blockLot: '08-03', address: '6 Cobblestone Gate', builder: 'Daytona Homes', model: 'Willow', interior: 'Neoclassical Revival', type: 'Detached House', sqft: 1868, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'No', garageType: 'Double Attached', price: '$524,900.00', possession: 'Immediate' },
    { id: 'co5', status: 'Available', blockLot: '06-29', address: '15 Cobblestone Gate', builder: 'Daytona Homes', model: 'Talo', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1457, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Detached', price: '$414,900.00', possession: '7-9 Month' },
    { id: 'co6', status: 'Available', blockLot: '08-05', address: '10 Cobblestone Gate', builder: 'Daytona Homes', model: 'Willow', interior: 'Neoclassical Revival', type: 'Detached House', sqft: 1868, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'No', garageType: 'Double Attached', price: '$522,700.00', possession: 'Immediate' },
    { id: 'co7', status: 'Available', blockLot: '08-04', address: '8 Cobblestone Gate', builder: 'Daytona Homes', model: 'Willow', interior: 'Ethereal Zen', type: 'Detached House', sqft: 1868, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'No', garageType: 'Double Attached', price: '$524,000.00', possession: 'Immediate' },
    { id: 'co8', status: 'Available', blockLot: '06-28', address: '13 Cobblestone Gate', builder: 'Daytona Homes', model: 'Landon', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1565, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Attached', price: '$449,900.00', possession: '7-9 Month' },
    { id: 'co9', status: 'Available', blockLot: '06-24', address: '5 Cobblestone Gate', builder: 'Daytona Homes', model: 'Landon', interior: 'Neoclassical Revival', type: 'Duplex/SEMI', sqft: 1565, bed: 3, bath: 2.5, sideEntry: 'TBD', landscaped: 'Yes', garageType: 'Double Attached', price: '$439,900.00', possession: 'Immediate' },
  ],
  edgemont: [
    { id: 'ed1', status: 'Available', blockLot: '05-41', address: '20620 - 43 Avenue NW', builder: 'Brookfield', model: 'Easton', interior: 'Neoclassical Revival', type: 'Single Family Architect', sqft: 1657, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'No', garageType: 'Double Attached', price: '$544,900.00', possession: '6-8 Months' },
    { id: 'ed2', status: 'Available', blockLot: '08-01', address: '4140 - 208 Street NW', builder: 'Brookfield', model: 'Grayson', interior: 'Neoclassical Revival', type: 'Single Family Architect', sqft: 1795, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'No', garageType: 'Double Attached', price: '$564,900.00', possession: '6-8 Months' },
    { id: 'ed3', status: 'Available', blockLot: '08-02', address: '4136 - 208 Street NW', builder: 'Brookfield', model: 'Easton', interior: 'Haute Contemporary', type: 'Single Family Architect', sqft: 1657, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'No', garageType: 'Double Attached', price: '$534,900.00', possession: '6-8 Months' },
    { id: 'ed4', status: 'Available', blockLot: '08-03', address: '4132 - 208 Street NW', builder: 'Brookfield', model: 'Grayson', interior: 'Neoclassical Revival', type: 'Single Family Architect', sqft: 1795, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'No', garageType: 'Double Attached', price: '$549,900.00', possession: '6-8 Months' },
    { id: 'ed5', status: 'Available', blockLot: '08-08', address: '4112 - 208 Street NW', builder: 'Brookfield', model: 'Willow', interior: 'Ethereal Zen', type: 'Single Family Architect', sqft: 1868, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'No', garageType: 'Double Attached', price: '$569,900.00', possession: '7-9 Months' },
    { id: 'ed6', status: 'Available', blockLot: '08-07', address: '4116 - 208 Street NW', builder: 'Brookfield', model: 'Grayson', interior: 'Haute Contemporary', type: 'Single Family Architect', sqft: 1795, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'No', garageType: 'Double Attached', price: '$559,900.00', possession: '7-9 Months' },
    { id: 'ed7', status: 'Available', blockLot: '05-42', address: '20624 - 43 Avenue NW', builder: 'Brookfield', model: 'Sicily', interior: 'Haute Contemporary', type: 'Single Family Architect', sqft: 2104, bed: 4, bath: 2.5, sideEntry: 'Yes', landscaped: 'No', garageType: 'Double Attached', price: '$609,900.00', possession: '6-8 Months' },
    { id: 'ed8', status: 'Available', blockLot: '05-40', address: '20616 - 43 Avenue NW', builder: 'Brookfield', model: 'Willow', interior: 'Ethereal Zen', type: 'Single Family Architect', sqft: 1868, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'No', garageType: 'Double Attached', price: '$569,900.00', possession: '4-6 Months' },
    { id: 'ed9', status: 'Available', blockLot: '05-39', address: '20612 - 43 Avenue NW', builder: 'Brookfield', model: 'Sydney', interior: 'Neoclassical Revival', type: 'Single Family Architect', sqft: 2208, bed: 4, bath: 2.5, sideEntry: 'Yes', landscaped: 'No', garageType: 'Double Attached', price: '$614,900.00', possession: '4-6 Months' },
  ],
  elan: [
    { id: 'el1', status: 'Available', blockLot: '7-1', address: '5418 69 ST', builder: 'Carrington Communities', model: 'The Orchid 20', interior: 'Standard', type: 'Detached House', sqft: 1741, bed: 4, bath: 3, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Garage Detached', price: '$558,500', possession: '2025-10-01' },
    { id: 'el2', status: 'Available', blockLot: '7-12', address: '5407 PARC REUNIS WY', builder: 'Carrington Communities', model: 'The Mahogany 24', interior: 'Standard', type: 'Detached House', sqft: 2226, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Garage Detached', price: '$617,800', possession: '2025-10-01' },
    { id: 'el3', status: 'Available', blockLot: '7-4', address: '5412 69 ST', builder: 'Carrington Communities', model: 'The Orchid 20', interior: 'Standard', type: 'Detached House', sqft: 1746, bed: 4, bath: 3, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Garage Detached', price: '$548,000', possession: 'Immediate' },
    { id: 'el4', status: 'Available', blockLot: '3-26', address: '5107 71 ST', builder: 'Carrington Communities', model: 'The Maple 24', interior: 'Standard', type: 'Detached House', sqft: 1996, bed: 3, bath: 3, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Garage Detached', price: '$578,000', possession: '2025-10-01' },
    { id: 'el5', status: 'Available', blockLot: '1-20', address: '7122 52 AV', builder: 'Carrington Communities', model: 'The Pine 22', interior: 'Standard', type: 'Detached House', sqft: 1755, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Garage Detached', price: '$569,000', possession: 'Immediate' },
    { id: 'el6', status: 'Available', blockLot: '3-22', address: '5100 PARC REUNIS WY', builder: 'Carrington Communities', model: 'Standard', interior: 'Standard', type: 'Detached House', sqft: 2064, bed: 3, bath: 2.5, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Parking Pad', price: '$499,800', possession: 'TBD' },
    { id: 'el7', status: 'Available', blockLot: '5-31', address: '6909 51 AV', builder: 'Carrington Communities', model: 'Standard', interior: 'Standard', type: 'Detached House', sqft: 1867, bed: 4, bath: 3, sideEntry: 'Yes', landscaped: 'Yes', garageType: 'Double Garage Detached', price: '$579,800', possession: 'TBD' },
  ],
  glenridding: [
    { id: 'gl1', status: 'Available', blockLot: '03-27', address: '#43, 16231 19 Avenue SW', builder: 'City Homes', model: 'Cedar', interior: 'Ethereal Zen', type: 'Condo/Townhouse', sqft: 505, bed: 1, bath: 1, sideEntry: 'No', landscaped: 'Yes', garageType: 'No Garage (Surface)', price: '$189,900.00', possession: '4-6 Months' },
    { id: 'gl2', status: 'Available', blockLot: '03-33', address: '#37, 16231 19 Avenue SW', builder: 'City Homes', model: 'Cedar', interior: 'Haute Contemporary', type: 'Condo/Townhouse', sqft: 505, bed: 1, bath: 1, sideEntry: 'No', landscaped: 'Yes', garageType: 'No Garage (Surface)', price: '$199,500.00', possession: '4-6 Months' },
    { id: 'gl3', status: 'Available', blockLot: '05-47', address: '#23, 16231 - 19 Avenue SW', builder: 'City Homes', model: 'Fen', interior: 'Ethereal Zen', type: 'Condo/Townhouse', sqft: 1274, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'Yes', garageType: 'Single Attached', price: '$337,400.00', possession: '2-4 Months' },
    { id: 'gl4', status: 'Available', blockLot: '05-50', address: '#20, 16231 - 19 Avenue SW', builder: 'City Homes', model: 'Fen', interior: 'Haute Contemporary', type: 'Condo/Townhouse', sqft: 1274, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'Yes', garageType: 'Single Attached', price: '$332,400.00', possession: '2-4 Months' },
    { id: 'gl5', status: 'Available', blockLot: '03-26', address: '#44, 16231 19 Avenue SW', builder: 'City Homes', model: 'Fen', interior: 'Neoclassical Revival', type: 'Condo/Townhouse', sqft: 1274, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'Yes', garageType: 'Single Attached', price: '$347,400.00', possession: '4-6 Months' },
    { id: 'gl6', status: 'Available', blockLot: '03-29', address: '#41, 16231 19 Avenue SW', builder: 'City Homes', model: 'Fen', interior: 'Neoclassical Revival', type: 'Condo/Townhouse', sqft: 1274, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'Yes', garageType: 'Single Attached', price: '$342,400.00', possession: '4-6 Months' },
    { id: 'gl7', status: 'Available', blockLot: '03-32', address: '#38, 16231 19 Avenue SW', builder: 'City Homes', model: 'Fen', interior: 'Neoclassical Revival', type: 'Condo/Townhouse', sqft: 1274, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'Yes', garageType: 'Single Attached', price: '$347,400.00', possession: '4-6 Months' },
    { id: 'gl8', status: 'Available', blockLot: '05-53', address: '#17, 16231 - 19 Avenue SW', builder: 'City Homes', model: 'Fen', interior: 'Ethereal Zen', type: 'Condo/Townhouse', sqft: 1274, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'Yes', garageType: 'Single Attached', price: '$332,400.00', possession: '2-4 Months' },
    { id: 'gl9', status: 'Available', blockLot: '03-28', address: '#42, 16231 19 Avenue SW', builder: 'City Homes', model: 'Cedar', interior: 'Neoclassical Revival', type: 'Condo/Townhouse', sqft: 505, bed: 1, bath: 1, sideEntry: 'No', landscaped: 'Yes', garageType: 'No Garage (Surface)', price: '$189,900.00', possession: '4-6 Months' },
    { id: 'gl10', status: 'Available', blockLot: '03-30', address: '#40, 16231 19 Avenue SW', builder: 'City Homes', model: 'Birch', interior: 'Ethereal Zen', type: 'Condo/Townhouse', sqft: 1246, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'Yes', garageType: 'Double Attached', price: '$349,900.00', possession: '4-6 Months' },
    { id: 'gl11', status: 'Available', blockLot: '03-25', address: '#45, 16231 19 Avenue SW', builder: 'City Homes', model: 'Birch', interior: 'Haute Contemporary', type: 'Condo/Townhouse', sqft: 1246, bed: 3, bath: 2.5, sideEntry: 'No', landscaped: 'Yes', garageType: 'Double Attached', price: '$354,900.00', possession: '4-6 Months' },
  ],
  hearthstone: [
    { id: 'he1', status: 'Pending', blockLot: '7-49', address: '1061 Cornerstone Way', builder: 'Excel Homes', model: 'Fullerton', interior: 'Standard', type: 'Single Family', sqft: 2043, bed: 3, bath: 2, sideEntry: 'Yes', landscaped: 'Front Yard', garageType: 'Double Attached', price: '$544,990', possession: 'Dec 25, 2012' },
    { id: 'he2', status: 'Available', blockLot: '4-34', address: '1029 Heathstone Blvd', builder: 'Excel Homes', model: 'Fisher', interior: 'Standard', type: 'Single Family', sqft: 1380, bed: 3, bath: 2, sideEntry: 'Yes', landscaped: 'Front Yard', garageType: 'Double Attached', price: '$429,990', possession: 'Nov 25, 2026' },
    { id: 'he3', status: 'Available', blockLot: '7-50', address: '1065 Cornerstone Way', builder: 'Excel Homes', model: 'Cypress', interior: 'Standard', type: 'Single Family', sqft: 1539, bed: 3, bath: 2, sideEntry: 'Yes', landscaped: 'Front Yard', garageType: 'Double Attached', price: '$509,990', possession: 'Dec 25, 2008' },
    { id: 'he4', status: 'Available', blockLot: '7-48', address: '1057 Cornerstone Way', builder: 'Excel Homes', model: 'Whistler', interior: 'Standard', type: 'Single Family', sqft: 2224, bed: 3, bath: 2, sideEntry: 'Yes', landscaped: 'Front Yard', garageType: 'Double Attached', price: '$581,990', possession: 'Dec 25, 2008' },
    { id: 'he5', status: 'Available', blockLot: '7-51', address: '1069 Cornerstone Way', builder: 'Excel Homes', model: 'Whistler', interior: 'Standard', type: 'Single Family', sqft: 2224, bed: 3, bath: 2, sideEntry: 'Yes', landscaped: 'Front Yard', garageType: 'Double Attached', price: '$571,990', possession: 'Dec 25, 2003' },
    { id: 'he6', status: 'Available', blockLot: '7-46', address: '1049 Cornerstone Way', builder: 'Excel Homes', model: 'Fairview', interior: 'Standard', type: 'Single Family', sqft: 1879, bed: 3, bath: 2, sideEntry: 'Yes', landscaped: 'Front Yard', garageType: 'Double Attached', price: '$540,990', possession: 'Jan 26, 2009' },
    { id: 'he7', status: 'Available', blockLot: '7-43', address: '1065 Cornerstone Way', builder: 'Excel Homes', model: 'Cypress', interior: 'Standard', type: 'Single Family', sqft: 1539, bed: 3, bath: 2, sideEntry: 'Yes', landscaped: 'Front Yard', garageType: 'Double Attached', price: '$491,990', possession: 'Jan 26, 2014' },
    { id: 'he8', status: 'Available', blockLot: '7-44', address: '1041 Cornerstone Way', builder: 'Excel Homes', model: 'Whistler', interior: 'Standard', type: 'Single Family', sqft: 2224, bed: 3, bath: 2, sideEntry: 'Yes', landscaped: 'Front Yard', garageType: 'Double Attached', price: '$540,990', possession: 'Jan 26, 2022' },
    { id: 'he9', status: 'Available', blockLot: '6-34', address: '1064 Cornerstone Way', builder: 'Excel Homes', model: 'Norquay', interior: 'Standard', type: 'Single Family', sqft: 2445, bed: 4, bath: 2, sideEntry: 'Yes', landscaped: 'Front Yard', garageType: 'Double Attached', price: '$621,990', possession: 'Jan 26, 2008' },
    { id: 'he10', status: 'Available', blockLot: '4-35', address: '1033 Hearthstone Blvd', builder: 'Excel Homes', model: 'Ripley End', interior: 'Standard', type: 'Single Family', sqft: 1458, bed: 3, bath: 2, sideEntry: 'Yes', landscaped: 'Front Yard', garageType: 'Rear Double Attached', price: '$419,990', possession: 'Feb 15, 2026' }
  ]
};


const REQUESTED_MODEL_TYPES = [
  'Fen', 'Hudson', 'null', 'Birch', 'Luminoso', 'Sydney', 'Sicily', 'Cedar', 'Lozano', 'Cooper', 'Dallas', 'Maison', 'Lusso', 'Easton', 'Willow', 'Landon', 'Grayson', 'Talo'
];

const inventoryDefaultsByModel = Object.values(INVENTORY_DATA)
  .flat()
  .reduce<Record<string, ModelPropertyDefault>>((acc, item) => {
    const modelType = item.model?.trim() || 'null';
    if (!acc[modelType]) {
      acc[modelType] = {
        id: modelType.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        modelType,
        beds: item.bed,
        bath: String(item.bath),
        size: item.sqft,
        garage: item.garageType || '',
        propType: item.type || '',
        denLevel: item.denLevel || '',
        sideEntry: item.sideEntry || '',
        landscaped: item.landscaped || '',
        basement: item.basement || 'Unfinished'
      };
    }
    return acc;
  }, {});

REQUESTED_MODEL_TYPES.forEach(modelType => {
  if (!inventoryDefaultsByModel[modelType]) {
    inventoryDefaultsByModel[modelType] = {
      id: modelType.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'null',
      modelType,
      beds: 0,
      bath: '',
      size: 0,
      garage: '',
      propType: '',
      denLevel: '',
      sideEntry: '',
      landscaped: '',
      basement: ''
    };
  }
});

export const MODEL_PROPERTY_DEFAULTS: ModelPropertyDefault[] = Object.values(inventoryDefaultsByModel)
  .sort((a, b) => a.modelType.localeCompare(b.modelType));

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
    avgSoldPrice: avgPriceValue ? `$${(avgPriceValue / 1000).toFixed(0)}k` : 'N/A',
    landmarks: generateLandmarks(c.lat, c.lng, c.id)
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

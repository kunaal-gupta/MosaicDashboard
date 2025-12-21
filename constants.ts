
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

// Regional Mapping Utility
export const REGION_MAPPING: Record<string, string> = {
    'Charlesworth': 'South East Edmonton',
    'Alces': 'South East Edmonton',
    'Aster': 'South East Edmonton',
    'Mattson': 'South East Edmonton',
    'Walker': 'South East Edmonton',
    'Laurel': 'South East Edmonton',
    'Keswick': 'South West Edmonton',
    'Glenridding Ravine': 'South West Edmonton',
    'Stillwater': 'South West Edmonton',
    'Ambleside': 'South West Edmonton',
    'Edgemont': 'West Edmonton',
    'Kinglet Gardens': 'West Edmonton',
    'Cherot': 'West Edmonton',
    'Copperhaven': 'West Edmonton',
    'Cambrian': 'Sherwood Park',
    'Hearthstone': 'Sherwood Park',
    'Elan': 'Beaumont'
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
    { id: 'cw-1', community: 'Charlesworth', address: '3617 5A Avenue', listPrice: '$649,900', soldPrice: '$620,000', dom: 267, beds: 4, baths: '3', sqft: 2087, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'cw-2', community: 'Charlesworth', address: '131 61 Street', listPrice: '$449,900', soldPrice: '$445,000', dom: 36, beds: 3, baths: '2.1', sqft: 1431, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'cw-3', community: 'Charlesworth', address: '5155 1A Avenue', listPrice: '$484,900', soldPrice: '$470,000', dom: 67, beds: 3, baths: '2.1', sqft: 1622, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Partly Finished', separateEntrance: 'No', denLevel: 'Main' },
    { id: 'cw-4', community: 'Charlesworth', address: '211 55 Street', listPrice: '$518,900', soldPrice: '$505,000', dom: 41, beds: 3, baths: '2.1', sqft: 1738, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: '' },
    { id: 'cw-5', community: 'Charlesworth', address: '245 CHARLESWORTH Drive', listPrice: '$529,000', soldPrice: '$509,000', dom: 79, beds: 3, baths: '2.1', sqft: 1639, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: '', denLevel: '' },
    { id: 'cw-6', community: 'Charlesworth', address: '623 36 Street', listPrice: '$479,000', soldPrice: '$477,000', dom: 32, beds: 3, baths: '2.1', sqft: 1420, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Partly Finished', separateEntrance: '', denLevel: '' },
    { id: 'cw-7', community: 'Charlesworth', address: '116 61 Street', listPrice: '$450,000', soldPrice: '$450,000', dom: 19, beds: 3, baths: '3.1', sqft: 1411, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'No', denLevel: '' },
    { id: 'cw-8', community: 'Charlesworth', address: '3680 5 Avenue', listPrice: '$499,900', soldPrice: '$499,900', dom: 129, beds: 4, baths: '3', sqft: 1713, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: '' },
    { id: 'cw-9', community: 'Charlesworth', address: '223 59 Street', listPrice: '$464,900', soldPrice: '$480,100', dom: 4, beds: 3, baths: '2.1', sqft: 1528, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'cw-10', community: 'Charlesworth', address: '224 60 Street', listPrice: '$469,000', soldPrice: '$485,000', dom: 15, beds: 3, baths: '3.1', sqft: 1543, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Partly Finished', separateEntrance: 'No', denLevel: 'Main' },
    { id: 'cw-11', community: 'Charlesworth', address: '3971 5 Avenue', listPrice: '$698,800', soldPrice: '$683,500', dom: 76, beds: 4, baths: '3.1', sqft: 2556, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: '', denLevel: 'Main' },
    { id: 'cw-12', community: 'Charlesworth', address: '138 63 Street', listPrice: '$449,900', soldPrice: '$475,000', dom: 6, beds: 3, baths: '2.1', sqft: 1466, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'cw-13', community: 'Charlesworth', address: '259 CHARLESWORTH Drive', listPrice: '$449,900', soldPrice: '$451,000', dom: 17, beds: 3, baths: '2.1', sqft: 1432, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: '' },
    { id: 'cw-14', community: 'Charlesworth', address: '177 62 Street SW', listPrice: '$435,000', soldPrice: '$447,000', dom: 8, beds: 3, baths: '2.1', sqft: 1397, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'cw-15', community: 'Charlesworth', address: '5222 1B Avenue', listPrice: '$547,900', soldPrice: '$535,000', dom: 86, beds: 3, baths: '3.1', sqft: 1667, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'cw-16', community: 'Charlesworth', address: '108 37 Street', listPrice: '$745,000', soldPrice: '$730,000', dom: 38, beds: 4, baths: '5', sqft: 2369, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'cw-17', community: 'Charlesworth', address: '3651 5 Avenue SW', listPrice: '$567,900', soldPrice: '$567,000', dom: 43, beds: 3, baths: '2.1', sqft: 1746, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'cw-18', community: 'Charlesworth', address: '3631 6 Avenue', listPrice: '$499,900', soldPrice: '$499,900', dom: 282, beds: 3, baths: '2.1', sqft: 1564, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'cw-19', community: 'Charlesworth', address: '520 56 Street', listPrice: '$749,900', soldPrice: '$749,888', dom: 24, beds: 5, baths: '4', sqft: 2452, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'cw-20', community: 'Charlesworth', address: '409 41 Street', listPrice: '$589,000', soldPrice: '$560,000', dom: 26, beds: 3, baths: '3', sqft: 1716, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'cw-21', community: 'Charlesworth', address: '723 57 Street', listPrice: '$574,800', soldPrice: '$565,000', dom: 2, beds: 3, baths: '2.2', sqft: 1987, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: '', denLevel: '' },
    { id: 'cw-22', community: 'Charlesworth', address: '5168 2 Avenue', listPrice: '$619,900', soldPrice: '$611,000', dom: 23, beds: 3, baths: '3.1', sqft: 2077, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'cw-23', community: 'Charlesworth', address: '3620 8 Avenue', listPrice: '$434,900', soldPrice: '$440,000', dom: 7, beds: 4, baths: '3.1', sqft: 1569, buildingType: 'Half Duplex', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'cw-24', community: 'Charlesworth', address: '5184 1A Avenue SW', listPrice: '$435,000', soldPrice: '$445,000', dom: 39, beds: 3, baths: '3.1', sqft: 1196, buildingType: 'Half Duplex', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: 'Basement' },
  ],
  alces: [
    { id: 'al-1', community: 'Alces', address: '460 29 Street', listPrice: '$499,900', soldPrice: '$490,000', dom: 49, beds: 3, baths: '2.1', sqft: 1642, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'al-2', community: 'Alces', address: '112 29 Street', listPrice: '$769,000', soldPrice: '$745,000', dom: 54, beds: 4, baths: '4', sqft: 2241, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'al-3', community: 'Alces', address: '424 33 Street', listPrice: '$599,327', soldPrice: '$589,332', dom: 105, beds: 3, baths: '2.1', sqft: 2046, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'al-4', community: 'Alces', address: '104 29 Street', listPrice: '$829,000', soldPrice: '$818,000', dom: 33, beds: 5, baths: '4', sqft: 2724, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'al-5', community: 'Alces', address: '404 29 Street', listPrice: '$499,900', soldPrice: '$499,900', dom: 22, beds: 4, baths: '3', sqft: 1776, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: '' },
    { id: 'al-6', community: 'Alces', address: '123 30 Street', listPrice: '$710,000', soldPrice: '$695,000', dom: 54, beds: 3, baths: '3', sqft: 2153, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'al-7', community: 'Alces', address: '125 29A Street', listPrice: '$849,000', soldPrice: '$830,000', dom: 41, beds: 5, baths: '5', sqft: 2632, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'al-8', community: 'Alces', address: '431 29 Street', listPrice: '$549,900', soldPrice: '$549,900', dom: 49, beds: 3, baths: '2.1', sqft: 1840, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: 'Main' },
    { id: 'al-9', community: 'Alces', address: '2804 1 Avenue', listPrice: '$729,000', soldPrice: '$715,000', dom: 28, beds: 4, baths: '4', sqft: 2379, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'al-10', community: 'Alces', address: '2756 1 Avenue', listPrice: '$799,000', soldPrice: '$790,000', dom: 20, beds: 5, baths: '4', sqft: 2638, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'al-11', community: 'Alces', address: '323 29 Street', listPrice: '$579,900', soldPrice: '$570,000', dom: 64, beds: 3, baths: '2.1', sqft: 1840, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'al-12', community: 'Alces', address: '108 29 Street', listPrice: '$715,000', soldPrice: '$700,000', dom: 49, beds: 4, baths: '4', sqft: 2314, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'al-13', community: 'Alces', address: '452 33 Street', listPrice: '$656,122', soldPrice: '$644,000', dom: 121, beds: 3, baths: '3', sqft: 2293, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'al-14', community: 'Alces', address: '331 28 Street', listPrice: '$579,900', soldPrice: '$574,900', dom: 31, beds: 3, baths: '2.1', sqft: 1994, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'al-15', community: 'Alces', address: '220 30 Street SW', listPrice: '$774,900', soldPrice: '$758,100', dom: 8, beds: 4, baths: '3', sqft: 2401, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'al-16', community: 'Alces', address: '444 32 Street', listPrice: '$475,900', soldPrice: '$475,000', dom: 11, beds: 3, baths: '2.1', sqft: 1447, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'al-17', community: 'Alces', address: '427 28 Street', listPrice: '$579,900', soldPrice: '$579,900', dom: 39, beds: 3, baths: '2.1', sqft: 2050, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'al-18', community: 'Alces', address: '304 28 Street', listPrice: '$515,000', soldPrice: '$507,000', dom: 35, beds: 3, baths: '2.1', sqft: 1528, buildingType: 'Half Duplex', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
  ],
  aster: [
    { id: 'as-1', community: 'Aster', address: '1233 16A Avenue', listPrice: '$629,997', soldPrice: '$629,998', dom: 112, beds: 4, baths: '2.1', sqft: 2242, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'as-2', community: 'Aster', address: '1213 11 Avenue', listPrice: '$799,900', soldPrice: '$795,000', dom: 48, beds: 5, baths: '4', sqft: 2345, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'as-3', community: 'Aster', address: '1647 16 Avenue', listPrice: '$529,900', soldPrice: '$520,000', dom: 35, beds: 3, baths: '2.1', sqft: 1711, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: '' },
    { id: 'as-4', community: 'Aster', address: '1608 16 Street', listPrice: '$564,500', soldPrice: '$560,000', dom: 108, beds: 3, baths: '2.1', sqft: 1774, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: 'Upper Level(s)' },
    { id: 'as-5', community: 'Aster', address: '1619 14 Street', listPrice: '$799,900', soldPrice: '$799,900', dom: 34, beds: 4, baths: '5', sqft: 2287, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'as-6', community: 'Aster', address: '1507 11 Avenue', listPrice: '$650,000', soldPrice: '$650,000', dom: 98, beds: 5, baths: '3', sqft: 2431, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'as-7', community: 'Aster', address: '1420 11 Avenue', listPrice: '$639,900', soldPrice: '$615,000', dom: 61, beds: 3, baths: '3', sqft: 2034, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'as-8', community: 'Aster', address: '1652 13 Street', listPrice: '$679,500', soldPrice: '$655,000', dom: 94, beds: 4, baths: '3', sqft: 2155, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'as-9', community: 'Aster', address: '1216 15 Street', listPrice: '$679,900', soldPrice: '$667,000', dom: 41, beds: 5, baths: '4', sqft: 2439, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'as-10', community: 'Aster', address: '1308 13 Avenue', listPrice: '$569,998', soldPrice: '$569,998', dom: 129, beds: 3, baths: '3', sqft: 1753, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'as-11', community: 'Aster', address: '1223 14 Avenue', listPrice: '$659,900', soldPrice: '$650,000', dom: 23, beds: 3, baths: '4', sqft: 1877, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'as-12', community: 'Aster', address: '1237 16A Avenue', listPrice: '$715,250', soldPrice: '$675,000', dom: 181, beds: 4, baths: '3', sqft: 2477, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'as-13', community: 'Aster', address: '1231 14 Avenue', listPrice: '$659,900', soldPrice: '$659,900', dom: 21, beds: 3, baths: '4', sqft: 1948, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'as-14', community: 'Aster', address: '1235 14 Avenue', listPrice: '$529,998', soldPrice: '$529,998', dom: 111, beds: 3, baths: '2.1', sqft: 1553, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'as-15', community: 'Aster', address: '1227 14 Avenue', listPrice: '$659,900', soldPrice: '$650,000', dom: 30, beds: 3, baths: '4', sqft: 1870, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: 'Main' },
    { id: 'as-16', community: 'Aster', address: '1111 ASTER Boulevard', listPrice: '$515,250', soldPrice: '$507,000', dom: 11, beds: 3, baths: '2.1', sqft: 1421, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'as-17', community: 'Aster', address: '1607 16 Avenue', listPrice: '$415,000', soldPrice: '$400,000', dom: 20, beds: 3, baths: '2.1', sqft: 1181, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: '' },
  ],
  mattson: [
    { id: 'mt-1', community: 'Mattson', address: '6438 28 Avenue', listPrice: '$649,900', soldPrice: '$630,000', dom: 25, beds: 4, baths: '3', sqft: 2199, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'mt-2', community: 'Mattson', address: '6423 27 Avenue', listPrice: '$639,900', soldPrice: '$639,900', dom: 45, beds: 4, baths: '3', sqft: 2097, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'mt-3', community: 'Mattson', address: '6414 28 Avenue', listPrice: '$619,900', soldPrice: '$622,200', dom: 30, beds: 3, baths: '2.1', sqft: 2235, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'mt-4', community: 'Mattson', address: '2803 64 Street', listPrice: '$524,900', soldPrice: '$535,000', dom: 61, beds: 4, baths: '3', sqft: 1919, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'mt-5', community: 'Mattson', address: '2608 65 Street', listPrice: '$579,888', soldPrice: '$570,000', dom: 117, beds: 3, baths: '2.1', sqft: 1886, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'mt-6', community: 'Mattson', address: '2808 65 Street', listPrice: '$577,395', soldPrice: '$583,200', dom: 22, beds: 3, baths: '2.1', sqft: 1994, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'mt-7', community: 'Mattson', address: '6410 28 Avenue', listPrice: '$608,895', soldPrice: '$608,895', dom: 62, beds: 4, baths: '3', sqft: 2082, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: '', denLevel: '' },
    { id: 'mt-8', community: 'Mattson', address: '774 Mattson Drive', listPrice: '$503,895', soldPrice: '$503,895', dom: 65, beds: 4, baths: '3', sqft: 1713, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'No', denLevel: '' },
    { id: 'mt-9', community: 'Mattson', address: '750 Mattson Drive', listPrice: '$530,900', soldPrice: '$530,000', dom: 77, beds: 3, baths: '2.1', sqft: 1755, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
    { id: 'mt-10', community: 'Mattson', address: '741 MATTSON Drive', listPrice: '$848,000', soldPrice: '$820,000', dom: 98, beds: 6, baths: '5', sqft: 2021, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Fully Finished', separateEntrance: 'Yes', denLevel: '' },
  ],
  keswick: [
    { id: 'sw-1', community: 'Keswick', address: '123 Keswick Dr', listPrice: '$750,000', soldPrice: '$740,000', dom: 14, beds: 4, baths: '3.5', sqft: 2600, buildingType: 'Detached Single Family', style: '2 Storey', basement: 'Unfinished', separateEntrance: 'Yes', denLevel: '' },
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

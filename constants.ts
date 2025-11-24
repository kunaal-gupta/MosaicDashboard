import { AgentProfile, Community } from './types';

export const AGENT_DATA: AgentProfile = {
  name: "George Fahmy",
  title: "Broker, Team Lead - New Homes Division",
  brokerage: "Mozaic Realty Group",
  location: "Edmonton, AB",
  phone: "587-905-0600",
  email: "newhomes@mozaicrealty.ca",
  imageUrl: "https://ui-avatars.com/api/?name=George+Fahmy&background=0D9488&color=fff&size=256" 
};

// Real coordinates for Edmonton area communities
export const COMMUNITIES: Community[] = [
  { id: 'cherot', name: 'Cherot', inventoryCount: 3, lat: 53.6200, lng: -113.6200, type: 'Estate', minPrice: '$650k' },
  { id: 'copperhaven', name: 'Copperhaven', inventoryCount: 9, lat: 53.5350, lng: -113.9180, type: 'Single Family', minPrice: '$450k' },
  { id: 'kinglet', name: 'Kinglet Gardens', inventoryCount: 12, lat: 53.5930, lng: -113.6600, type: 'Duplex', minPrice: '$400k' },
  { id: 'edgemont', name: 'Edgemont', inventoryCount: 7, lat: 53.4680, lng: -113.6780, type: 'Townhouse', minPrice: '$350k' },
  { id: 'stillwater', name: 'Stillwater', inventoryCount: 10, lat: 53.4560, lng: -113.6840, type: 'Single Family', minPrice: '$420k' },
  { id: 'keswick', name: 'Keswick', inventoryCount: 29, lat: 53.4180, lng: -113.6350, type: 'Estate', minPrice: '$700k' },
  { id: 'glenridding', name: 'Glenridding Ravine', inventoryCount: 11, lat: 53.4080, lng: -113.6200, type: 'Single Family', minPrice: '$500k' },
  { id: 'elan', name: 'Elan', inventoryCount: 7, lat: 53.3550, lng: -113.4300, type: 'Duplex', minPrice: '$410k' },
  { id: 'mattson', name: 'Mattson', inventoryCount: 2, lat: 53.4000, lng: -113.3900, type: 'Single Family', minPrice: '$480k' },
  { id: 'cambrian', name: 'Cambrian', inventoryCount: 10, lat: 53.5650, lng: -113.3100, type: 'Single Family', minPrice: '$460k' },
  { id: 'hearthstone', name: 'Hearthstone', inventoryCount: 12, lat: 53.5500, lng: -113.3000, type: 'Townhouse', minPrice: '$375k' },
];

export const TERMS_TEXT = [
  "All deposits must be made electronically (Due on condition day).",
  "Buyers: 5% | Investors: 10%",
  "Possessions to be confirmed.",
  "GST Rebate may not apply.",
  "Prices may change without notice.",
  "Subject to availability."
];
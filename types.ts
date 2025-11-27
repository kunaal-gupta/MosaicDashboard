export interface Community {
  id: string;
  name: string;
  inventoryCount: number;
  lat: number;
  lng: number;
  minPrice?: string;
  type: 'Single Family' | 'Townhouse' | 'Duplex' | 'Estate';
}

export interface InventoryItem {
  id: string;
  status: 'Available' | 'Pending' | 'Sold';
  blockLot: string;
  address: string;
  model: string;
  interior: string;
  type: string;
  sqft: number;
  bed: number;
  bath: number;
  sideEntry: string;
  landscaped: string;
  garageType: string;
  price: string;
  possession: string;
}

export interface AgentProfile {
  name: string;
  title: string;
  brokerage: string;
  location: string;
  phone: string;
  email: string;
  imageUrl: string;
}

export enum ViewMode {
  MAP = 'MAP',
  LIST = 'LIST',
  SEARCH = 'SEARCH'
}
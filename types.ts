export interface Community {
  id: string;
  name: string;
  inventoryCount: number;
  lat: number;
  lng: number;
  minPrice?: string;
  type: 'Single Family' | 'Townhouse' | 'Duplex' | 'Estate';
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
  LIST = 'LIST'
}
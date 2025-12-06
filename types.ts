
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

export interface BrandConfig {
  companyName: string;
  logoUrl: string | null;
  
  // Advanced Theming
  primaryColor: string; 
  secondaryColor: string;
  accentColor: string;
  
  agent: AgentProfile;
  terms: string[];
}

export interface User {
  id: string;
  username: string; // New: For login
  password?: string; // New: For login (simulated)
  partnerId?: string; // New: null if Super Admin, set if Partner Agency
  name: string;
  email: string;
  role: 'SuperAdmin' | 'PartnerAdmin' | 'Agent'; // Updated Roles
  status: 'Active' | 'Inactive';
  lastActive: string;
  
  // New Fields
  phone?: string;
  company?: string;
  persona?: 'Buyer' | 'Seller' | 'Agent' | 'Investor' | 'Builder' | 'Other';
}

export interface Partner {
  id: string;
  slug: string; // New: for URL generation e.g. /apex-homes
  companyName: string;
  contactName: string;
  email: string;
  domain: string;
  status: 'Live' | 'Draft';
  brandConfig?: BrandConfig; // New: Partners have their own branding
  
  // Extended Profile Details
  website?: string;
  address?: string;
  city?: string;
  province?: string;
  phone?: string;
  description?: string;
}


export interface Landmark {
  id: string;
  name: string;
  type: 'School' | 'Hospital' | 'Shopping' | 'Park' | 'Food';
  lat: number;
  lng: number;
  distance?: string;
}

export interface Community {
  id: string;
  name: string;
  inventoryCount: number;
  lat: number;
  lng: number;
  minPrice?: string;
  type: 'Single Family' | 'Townhouse' | 'Duplex' | 'Estate';
  landmarks?: Landmark[];
}

export interface InventoryItem {
  id: string;
  status: 'Available' | 'Pending' | 'Sold';
  blockLot: string;
  address: string;
  model: string;
  builder?: string;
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
  licenseNumber?: string;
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
  
  // Comprehensive Styling
  fontHeading?: string;
  fontBody?: string;
  borderRadius?: string; // '0px', '8px', '16px', '24px'
  
  // Content Customization
  heroTitle?: string;
  heroSubtitle?: string;
  
  agent: AgentProfile;
  terms: string[];
}

export interface User {
  id: string;
  username: string;
  password?: string;
  partnerId?: string;
  name: string;
  email: string;
  role: 'SuperAdmin' | 'Agent' | 'Builder/Client'; // Access Role
  status: 'Active' | 'Inactive';
  lastActive: string;
  phone?: string;
  company?: string;
  persona?: 'Buyer' | 'Seller' | 'Agent' | 'Investor' | 'Builder' | 'Other';
  
  // New Fields
  professionalRole?: 'Agent' | 'Broker' | 'Builder / Developer';
  title?: string;
  location?: string;
  brokerageName?: string;
  licenseNumber?: string;
  licenseExpiry?: string;
  profilePhoto?: string;
  notes?: string;
}

export interface Partner {
  id: string;
  slug: string;
  companyName: string;
  contactName: string;
  email: string;
  domain: string;
  status: 'Live' | 'Draft';
  brandConfig?: BrandConfig;
  website?: string;
  address?: string;
  city?: string;
  province?: string;
  phone?: string;
  description?: string;
  notes?: string;
}

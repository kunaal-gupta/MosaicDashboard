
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
  soldCount: number; // Added for Sales mode
  lat: number;
  lng: number;
  minPrice?: string;
  avgSoldPrice?: string; // Added for Sales mode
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

export interface PropertyNote {
  id: string;
  property_id: string;
  user_id: string;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface SalesItem {
  id: string;
  community: string;
  address: string;
  listPrice: string;
  soldPrice: string;
  dom: number; // Days On Market
  beds: number;
  baths: string; // 2.1 etc
  sqft: number;
  buildingType: string;
  style: string;
  basement: string;
  separateEntrance: string;
  denLevel: string;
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
  primaryColor: string; 
  secondaryColor: string;
  accentColor: string;
  fontHeading?: string;
  fontBody?: string;
  borderRadius?: string;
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
  role: 'SuperAdmin' | 'Agent' | 'Builder/Client';
  status: 'Active' | 'Inactive';
  lastActive: string;
  phone?: string;
  company?: string;
  persona?: 'Buyer' | 'Seller' | 'Agent' | 'Investor' | 'Builder' | 'Other';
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


export interface CommunitySchoolConfig {
  communityId: string;
  jrHighSchools: string[];
  srHighSchools: string[];
}

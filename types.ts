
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
  /* identifiers */
  id: string;

  /* classification */
  propertyBuilder?: string | null;
  propertyClass?: string | null;
  buildingType: string | null;
  propertyStyle?: string | null;

  /* location */
  community: string;
  address: string;

  /* physical attributes */
  yearBuilt?: number | null;
  beds: number | null;
  baths: number | null;
  size: number | null;
  floors: number | null;
  denLevel: string | null;
  zeroLotLine?: boolean | null;

  /* basement / entrance */
  basement: string | null;
  basementDevelopment?: string | null;
  separateEntrance: boolean | null;

  /* exterior / parking */
  garageType: string | null;
  landscaped: string | null;

  /* occupancy / fees */
  occupancy?: string | null;
  condoFees?: number | null;
  possession: string | null;

  /* misc */
  flooring?: string | null;
  appliancesIncluded?: boolean | null;
  floorPlanUrl?: string | null;
  addedDate?: string; // ISO timestamp

  /* transaction snapshot */
  status: 'Active' | 'Pending' | 'Sold' | 'Expired' | 'No Activity';
  listPrice: number | null;
  soldPrice: number | null;
  lastTransactionUpdate?: string | null;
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

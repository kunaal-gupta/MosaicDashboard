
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
  pendingCount?: number;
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
  model?: string | null;

  /* location */
  community: string;
  address: string;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  country?: string | null;
  blockLot?: string | null;
  legalPlan?: string | null;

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

  /* nearby schools */
  jrHighSchool?: string | null;
  srHighSchool?: string | null;

  /* occupancy / fees */
  occupancy?: string | null;
  condoFees?: number | null;
  cDom?: number | null;
  dom?: number | null;
  possession: string | null;
  possessionBuildbase?: string | null;

  /* misc */
  flooring?: string | null;
  interiors?: string | null;
  appliancesIncluded?: boolean | null;
  floorPlanUrl?: string | null;
  tour3dUrl?: string | null;
  floorPlanPhotos?: string[];
  addedDate?: string; // ISO timestamp

  /* transaction snapshot */
  status: 'Active' | 'Pending' | 'Sold' | 'Expired' ;
  listPrice: number | null;
  previousListPrice?: number | null;
  priceHistory?: Array<{
    price: number;
    date: string;
    status?: string | null;
  }>;
  soldPrice: number | null;
  soldDate: string | null;
  soldDateLabel?: string | null;
  lastTransactionUpdate?: string | null;
  isOurInventory?: boolean;
}


export interface SalesItem {
    /* identifiers */
    id: string;

    /* classification */
    propertyBuilder?: string | null;
    propertyClass?: string | null;
    buildingType: string | null;
    propertyStyle?: string | null;
    model?: string | null;

    /* location */
    community: string;
    address: string;
    blockLot?: string | null;
    legalPlan?: string | null;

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

    /* nearby schools */
    jrHighSchool?: string | null;
    srHighSchool?: string | null;

    /* occupancy / fees */
    occupancy?: string | null;
    condoFees?: number | null;
    cDom?: number | null;
    dom?: number | null;
    possession: string | null;
  possessionBuildbase?: string | null;

    /* misc */
    flooring?: string | null;
    interiors?: string | null;
    appliancesIncluded?: boolean | null;
    floorPlanUrl?: string | null;
    addedDate?: string; // ISO timestamp

    /* transaction snapshot */
    status: 'Active' | 'Pending' | 'Sold' | 'Expired';
    listPrice: number | null;
    previousListPrice?: number | null;
    soldPrice: number | null;
    soldDate: string | null;
    soldDateLabel?: string | null;
    lastTransactionUpdate?: string | null;
    isOurInventory?: boolean;

};

export interface AgentProfile {
  name: string;
  title: string;
  company: string;
  location: string;
  phone: string;
  email: string;
  imageUrl: string;
  companyBanner?: string;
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

export interface CreateUserInput {
  email: string;
  fullName: string;
  phoneNumber?: string | null;
  company?: string | null;
  accessRole: string;
  professionalRole?: string | null;
  status: string;
  jobTitle?: string | null;
  location?: string | null;
  licenseNumber: string;
  licenseExpiry?: string | null;
  internalNotes?: string | null;
  profilePhoto?: string | null;
  companyBanner?: string | null;
}

export interface User {
    jobTitle: string;
    accessRole: string;
    fullName: string;
    phoneNumber: string;
  id: string;
  username: string;
  partnerId?: string;
  name: string;
  email: string;
  role: 'SuperAdmin' | 'Agent' | 'Builder/Client';
  status: 'Active' | 'Inactive';
  lastActive: string;
  isActive?: boolean;
  activeSessionCount?: number;
  phone?: string;
  company?: string;
  professionalRole?: 'Agent' | 'Buyer Client' | 'Property Builder';
  title?: string;
  location?: string;
  licenseNumber?: string;
  licenseExpiry?: string | null;
  profilePhoto?: string | File | null;
  companyBanner?: string | File | null;
  internalNotes?: string;
  accessScope?: {
    permissions: {
      inventoryAccess: boolean;
      analyticsAccess: boolean;
  quickPossessionAccess?: boolean;
  promotionalsAccess?: boolean;
  modelsAccess?: boolean;
      inventoryCommunities: string[];
      analyticsCommunities: string[];
    };
    agentId: string;
    agentName: string;
    agentEmail: string;
  } | null;


}

export type AnnouncementDisplay = 'banner' | 'ticker' | 'popup';
export type AnnouncementFrequency = 'always' | 'once_per_session' | 'once_per_day';

export interface Announcement {
  automationKey?: string | null;
  id: string;
  title: string;
  message: string;
  display: AnnouncementDisplay;
  frequency: AnnouncementFrequency;
  startsAt: string;
  expiresAt: string | null;
  pages: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Partner {
  createdAt?: string;
  updatedAt?: string;
  id: string;
  slug: string;
  companyName: string;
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

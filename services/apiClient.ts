import { InventoryItem, SalesItem, Community, User, BrandConfig } from '../types';
import { DatabaseService as SQL } from './databaseService';
import { INVENTORY_DATA, SALES_DATA, COMMUNITIES, AGENT_DATA, TERMS_TEXT } from '../constants';

const INITIAL_USERS: User[] = [
    { id: '1', username: 'admin', password: 'password', role: 'SuperAdmin', name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now', phone: '587-555-0101', company: 'Mozaic Realty', professionalRole: 'Broker', brokerageName: 'Mozaic Realty Group', title: 'Broker, Team Lead', location: 'Edmonton, AB' },
    { id: '2', username: 'apex_admin', password: 'password', role: 'Builder/Client', partnerId: '1', name: 'David Miller', email: 'david@apexhomes.com', status: 'Active', lastActive: '12 mins ago', phone: '587-555-0102', company: 'Apex Homes', professionalRole: 'Builder / Developer', title: 'Sales Manager', location: 'Calgary, AB' },
];

/**
 * Mozaic Enterprise API Client
 * Connects to the Local SQL Simulation Layer (IndexedDB).
 * This ensures the app works without a separate Node.js process while providing persistent storage.
 */
export const MozaicAPI = {
  // --- SEEDING / MIGRATION ---
  async syncDatabase(): Promise<void> {
    const users = await SQL.query('users');
    if (users.length === 0) {
      console.log('SQL Migration: Initializing Local SQL Database...');
      
      // Seed Users
      await SQL.insert('users', INITIAL_USERS);
      
      // Seed Communities
      await SQL.insert('communities', COMMUNITIES);
      
      // Seed Inventory (Flattened)
      const flatInv: any[] = [];
      Object.entries(INVENTORY_DATA).forEach(([cid, items]) => {
        items.forEach(it => flatInv.push({ ...it, community_id: cid }));
      });
      await SQL.insert('inventory', flatInv);

      // Seed Sales (Flattened)
      const flatSales: any[] = [];
      Object.entries(SALES_DATA).forEach(([cid, items]) => {
        items.forEach(it => flatSales.push({ ...it, community_id: cid }));
      });
      await SQL.insert('sales', flatSales);

      // Seed Default Branding
      const defaultBranding: BrandConfig = {
        companyName: "MOZAIC",
        logoUrl: null,
        primaryColor: "#06b6d4",
        secondaryColor: "#0f172a",
        accentColor: "#ec4899",
        fontHeading: "Outfit",
        fontBody: "Plus Jakarta Sans",
        borderRadius: "1rem",
        agent: AGENT_DATA,
        terms: TERMS_TEXT
      };
      await SQL.updateRecord('config', { key: 'branding', value: defaultBranding });
    }
  },

  // --- AUTH & USERS ---
  async fetchUsers(): Promise<User[]> {
    return await SQL.query('users');
  },

  async saveUser(user: User): Promise<void> {
    await SQL.updateRecord('users', user);
  },

  // --- BRANDING ---
  async getBranding(): Promise<Partial<BrandConfig> | null> {
    const records = await SQL.query('config');
    const branding = records.find(r => r.key === 'branding');
    return branding ? branding.value : null;
  },

  async saveBranding(config: BrandConfig): Promise<void> {
    await SQL.updateRecord('config', { key: 'branding', value: config });
  },

  // --- INVENTORY (SQL Dashboard 1) ---
  async getInventory(): Promise<Record<string, InventoryItem[]>> {
    const data = await SQL.query('inventory');
    const grouped: Record<string, InventoryItem[]> = {};
    data.forEach((item: any) => {
      const cid = item.community_id;
      if (!grouped[cid]) grouped[cid] = [];
      grouped[cid].push(item);
    });
    return grouped;
  },

  async uploadBulkInventory(records: any[]): Promise<void> {
    // Normalization to SQL Table Schema
    const dbItems = records.map((r, i) => ({
      id: r.id || `inv_gen_${Date.now()}_${i}`,
      community_id: r.community_id || r.Community?.toLowerCase() || 'unknown',
      status: r.Status || 'Available',
      address: r.Address || 'N/A',
      model: r.Model || 'N/A',
      price: r.Price || '$0',
      sqft: Number(r.SqFt || 0),
      bed: Number(r.Bed || 0),
      bath: Number(r.Bath || 0),
      type: r.Type || 'Single Family',
      garageType: r.Garage || 'N/A',
      possession: r.Possession || 'TBD',
      landscaped: r.Landscaped || 'No',
      sideEntry: r.SideEntry || 'No',
      blockLot: r.BlockLot || '0-0'
    }));
    await SQL.insert('inventory', dbItems);
  },

  // --- SALES (SQL Dashboard 2) ---
  async getSales(): Promise<Record<string, SalesItem[]>> {
    const data = await SQL.query('sales');
    const grouped: Record<string, SalesItem[]> = {};
    data.forEach((item: any) => {
      const cid = item.community_id;
      if (!grouped[cid]) grouped[cid] = [];
      grouped[cid].push(item);
    });
    return grouped;
  },

  async uploadBulkSales(records: any[]): Promise<void> {
    const dbItems = records.map((r, i) => ({
      id: r.id || `sale_gen_${Date.now()}_${i}`,
      community_id: r.community_id || r.Community?.toLowerCase() || 'unknown',
      community: r.Community || 'Unknown',
      address: r.Address || 'N/A',
      soldPrice: r.SoldPrice || '$0',
      listPrice: r.ListPrice || '$0',
      dom: Number(r.DOM || 0),
      beds: Number(r.Beds || 0),
      baths: String(r.Baths || '2'),
      sqft: Number(r.SqFt || 0),
      buildingType: r.Type || 'Detached',
      style: r.Style || '2 Storey',
      basement: r.Basement || 'Unfinished',
      separateEntrance: r.SeparateEntrance || 'No'
    }));
    await SQL.insert('sales', dbItems);
  },

  // --- COMMUNITIES ---
  async getCommunities(): Promise<Community[]> {
    return await SQL.query('communities');
  }
};
import { InventoryItem, SalesItem, Community, User, BrandConfig } from '../types';
import { DatabaseService as SQL } from './databaseService';
import { INVENTORY_DATA, SALES_DATA, AGENT_DATA, TERMS_TEXT, COMMUNITIES } from '../constants';

const INITIAL_USERS: User[] = [
    { id: '1', username: 'admin', password: 'password', role: 'SuperAdmin', name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now', phone: '587-555-0101', company: 'Mozaic Realty', professionalRole: 'Broker', brokerageName: 'Mozaic Realty Group', title: 'Broker, Team Lead', location: 'Edmonton, AB' },
];

/**
 * Mozaic Enterprise API Client
 * Now connects to Local SQL Tables via DatabaseService.
 */
export const MozaicAPI = {
  // --- SQL DATA MIGRATION ---
  async syncDatabase(): Promise<void> {
    const existingUsers = await SQL.query('users');
    if (existingUsers.length > 0) return; // Already seeded

    console.log("SQL INITIALIZATION: Seeding relational tables...");

    // 1. Seed Users
    await SQL.insert('users', INITIAL_USERS);

    // 2. Seed Inventory (Map to SQL Schema)
    const dbInventory: any[] = [];
    Object.entries(INVENTORY_DATA).forEach(([commId, items]) => {
      const communityName = COMMUNITIES.find(c => c.id === commId)?.name || commId;
      items.forEach(item => {
        dbInventory.push({
          sales_status: item.status,
          block_lot: item.blockLot,
          address_display: item.address,
          address_key: SQL.generateAddressKey(item.address),
          community: communityName,
          community_info_link: '#',
          model: item.model,
          designer_interior: item.interior,
          type: item.type,
          floor_plan_link: '#',
          sqft: item.sqft,
          beds: item.bed,
          baths: item.bath,
          side_entry: item.sideEntry,
          landscaped: item.landscaped,
          garage_type: item.garageType,
          reg_price: item.price,
          approx_possession: item.possession
        });
      });
    });
    await SQL.insert('inventory', dbInventory);

    // 3. Seed Sales (Map to SQL Schema)
    const dbSales: any[] = [];
    Object.entries(SALES_DATA).forEach(([commId, items]) => {
        items.forEach(item => {
            dbSales.push({
                community: item.community,
                address_display: item.address,
                address_key: SQL.generateAddressKey(item.address),
                list_price: item.listPrice,
                sold_price: item.soldPrice,
                days_on_market: item.dom,
                beds: item.beds,
                baths: item.baths,
                size_sqft: item.sqft,
                building_type: item.buildingType,
                style: item.style,
                basement: item.basement,
                separate_entrance: item.separateEntrance,
                den_level: item.denLevel
            });
        });
    });
    await SQL.insert('sales', dbSales);

    // 4. Default Brand Config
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
    await SQL.saveRecord('config', { key: 'branding', value: defaultBranding });
  },

  // --- AUTH & USERS ---
  async fetchUsers(): Promise<User[]> {
    return await SQL.query('users');
  },

  async saveUser(user: User): Promise<void> {
    await SQL.saveRecord('users', user);
  },

  // --- BRANDING ---
  async getBranding(): Promise<Partial<BrandConfig> | null> {
    const record = await SQL.getRecord('config', 'branding');
    return record ? record.value : null;
  },

  async saveBranding(config: BrandConfig): Promise<void> {
    await SQL.saveRecord('config', { key: 'branding', value: config });
  },

  // --- INVENTORY (Mapping back to UI types) ---
  async getInventory(): Promise<Record<string, InventoryItem[]>> {
    const rows = await SQL.query('inventory');
    const grouped: Record<string, InventoryItem[]> = {};

    rows.forEach(row => {
      const commId = row.community.toLowerCase().replace(/\s+/g, '');
      if (!grouped[commId]) grouped[commId] = [];
      
      grouped[commId].push({
        id: `sql_inv_${row.inventory_id}`,
        status: row.sales_status,
        blockLot: row.block_lot,
        address: row.address_display,
        model: row.model,
        interior: row.designer_interior,
        type: row.type,
        sqft: row.sqft,
        bed: row.beds,
        bath: row.baths,
        sideEntry: row.side_entry,
        landscaped: row.landscaped,
        garageType: row.garage_type,
        price: row.reg_price,
        possession: row.approx_possession
      });
    });
    return grouped;
  },

  // --- SALES (Mapping back to UI types) ---
  async getSales(): Promise<Record<string, SalesItem[]>> {
    const rows = await SQL.query('sales');
    const grouped: Record<string, SalesItem[]> = {};

    rows.forEach(row => {
        const commId = row.community.toLowerCase().replace(/\s+/g, '');
        if (!grouped[commId]) grouped[commId] = [];

        grouped[commId].push({
            id: `sql_sale_${row.sales_id}`,
            community: row.community,
            address: row.address_display,
            listPrice: row.list_price,
            soldPrice: row.sold_price,
            dom: row.days_on_market,
            beds: row.beds,
            baths: row.baths,
            sqft: row.size_sqft,
            buildingType: row.building_type,
            style: row.style,
            basement: row.basement,
            separateEntrance: row.separate_entrance,
            denLevel: row.den_level
        });
    });
    return grouped;
  }
};
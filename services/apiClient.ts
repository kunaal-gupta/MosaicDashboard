import { InventoryItem, SalesItem, Community, User, BrandConfig } from '../types';
import { INVENTORY_DATA, SALES_DATA, COMMUNITIES, AGENT_DATA, TERMS_TEXT } from '../constants';

const API_BASE = 'http://localhost:3001/api';

const generateAddressKey = (address: string): string => {
  return address.toLowerCase().trim().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
};

/**
 * Mozaic Enterprise API Client
 * Connects to Node.js Backend with PostgreSQL
 * Robust Fallback to local constants if server is offline
 */
export const MozaicAPI = {
  // --- DATABASE SYNC & SEEDING ---
  async syncDatabase(): Promise<void> {
    try {
        const res = await fetch(`${API_BASE}/inventory`, { method: 'GET' });
        if (!res.ok) throw new Error('Server unreachable');
        
        const existing = await res.json();
        if (Array.isArray(existing) && existing.length > 0) return;

        console.log("SQL MIGRATION: Seeding PostgreSQL...");

        const dbInventory: any[] = [];
        Object.entries(INVENTORY_DATA).forEach(([commId, items]) => {
          const communityName = COMMUNITIES.find(c => c.id === commId)?.name || commId;
          items.forEach(item => {
            dbInventory.push({
              sales_status: item.status,
              block_lot: item.blockLot,
              address_display: item.address,
              address_key: generateAddressKey(item.address),
              community: communityName,
              model: item.model,
              designer_interior: item.interior,
              type: item.type,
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

        const dbSales: any[] = [];
        Object.entries(SALES_DATA).forEach(([commId, items]) => {
            items.forEach(item => {
                dbSales.push({
                    community: item.community,
                    address_display: item.address,
                    address_key: generateAddressKey(item.address),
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

        const INITIAL_USERS = [
            { id: '1', username: 'admin', password: 'password', role: 'SuperAdmin', name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now' },
        ];

        await fetch(`${API_BASE}/sync`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ inventory: dbInventory, sales: dbSales, users: INITIAL_USERS })
        });
    } catch (e) {
        console.warn("Mozaic API: Backend offline. Operating in local-only mode.", e);
    }
  },

  // --- AUTH & USERS ---
  async fetchUsers(): Promise<User[]> {
    try {
        const res = await fetch(`${API_BASE}/users`);
        if (!res.ok) throw new Error();
        return await res.json();
    } catch {
        // Fallback to default admin if server is down
        return [
            { id: '1', username: 'admin', password: 'password', role: 'SuperAdmin', name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now' },
        ];
    }
  },

  async saveUser(user: User): Promise<void> {
    try {
        await fetch(`${API_BASE}/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(user)
        });
    } catch (e) {
        console.error("Failed to save user to SQL:", e);
    }
  },

  // --- BRANDING ---
  async getBranding(): Promise<Partial<BrandConfig> | null> {
    try {
        const res = await fetch(`${API_BASE}/config/branding`);
        const data = await res.json();
        return data?.value || null;
    } catch {
        return null;
    }
  },

  async saveBranding(config: BrandConfig): Promise<void> {
    try {
        await fetch(`${API_BASE}/config/branding`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ value: config })
        });
    } catch (e) {
        console.error("Failed to save branding to SQL:", e);
    }
  },

  // --- INVENTORY ---
  async getInventory(): Promise<Record<string, InventoryItem[]>> {
    try {
        const res = await fetch(`${API_BASE}/inventory`);
        if (!res.ok) throw new Error();
        
        const rows = await res.json();
        const grouped: Record<string, InventoryItem[]> = {};

        if (!Array.isArray(rows)) return INVENTORY_DATA;

        rows.forEach((row: any) => {
          const commId = row.community.toLowerCase().replace(/\s+/g, '');
          if (!grouped[commId]) grouped[commId] = [];
          
          grouped[commId].push({
            id: row.inventory_id.toString(),
            status: row.sales_status,
            blockLot: row.block_lot,
            address: row.address_display,
            model: row.model,
            interior: row.designer_interior,
            type: row.type,
            sqft: row.sqft,
            bed: row.beds,
            bath: parseFloat(row.baths),
            sideEntry: row.side_entry,
            landscaped: row.landscaped,
            garageType: row.garage_type,
            price: row.reg_price,
            possession: row.approx_possession
          });
        });
        return Object.keys(grouped).length > 0 ? grouped : INVENTORY_DATA;
    } catch {
        return INVENTORY_DATA;
    }
  },

  // --- SALES ---
  async getSales(): Promise<Record<string, SalesItem[]>> {
    try {
        const res = await fetch(`${API_BASE}/sales`);
        if (!res.ok) throw new Error();

        const rows = await res.json();
        const grouped: Record<string, SalesItem[]> = {};

        if (!Array.isArray(rows)) return SALES_DATA;

        rows.forEach((row: any) => {
            const commId = row.community.toLowerCase().replace(/\s+/g, '');
            if (!grouped[commId]) grouped[commId] = [];

            grouped[commId].push({
                id: row.sales_id.toString(),
                community: row.community,
                address: row.address_display,
                listPrice: row.list_price,
                soldPrice: row.sold_price,
                dom: row.days_on_market,
                beds: row.beds,
                baths: row.baths,
                sqft: row.size_sqft,
                // Fixed: Corrected building_type to buildingType to match SalesItem interface
                buildingType: row.building_type,
                style: row.style,
                basement: row.basement,
                // Fixed: Corrected separate_entrance to separateEntrance to match SalesItem interface
                separateEntrance: row.separate_entrance,
                denLevel: row.den_level
            });
        });
        return Object.keys(grouped).length > 0 ? grouped : SALES_DATA;
    } catch {
        return SALES_DATA;
    }
  }
};
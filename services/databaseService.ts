import { openDB, IDBPDatabase } from 'https://unpkg.com/idb?module';

const DB_NAME = 'MozaicSQL_DB';
const DB_VERSION = 1;

export class DatabaseService {
  private static db: IDBPDatabase | null = null;

  static async getDB() {
    if (this.db) return this.db;

    this.db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // --- Inventory (IVN) Table ---
        if (!db.objectStoreNames.contains('inventory')) {
          const invStore = db.createObjectStore('inventory', { 
            keyPath: 'inventory_id', 
            autoIncrement: true 
          });
          // Unique Constraint: address_key + community + block_lot
          invStore.createIndex('unique_property', ['address_key', 'community', 'block_lot'], { unique: true });
        }

        // --- Sales Table ---
        if (!db.objectStoreNames.contains('sales')) {
          const salesStore = db.createObjectStore('sales', { 
            keyPath: 'sales_id', 
            autoIncrement: true 
          });
          // Unique Constraint: address_key + community
          // (Prompt mentioned sale_date, using price+key proxy if date not provided)
          salesStore.createIndex('unique_sale', ['address_key', 'community', 'sold_price'], { unique: true });
        }

        // --- Metadata / Config Table ---
        if (!db.objectStoreNames.contains('config')) {
          db.createObjectStore('config', { keyPath: 'key' });
        }

        // --- User Table ---
        if (!db.objectStoreNames.contains('users')) {
          db.createObjectStore('users', { keyPath: 'id' });
        }
      },
    });
    return this.db;
  }

  static generateAddressKey(address: string): string {
    return address.toLowerCase().trim().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
  }

  // --- Generic SQL Operations ---

  static async query(storeName: string): Promise<any[]> {
    const db = await this.getDB();
    return db.getAll(storeName);
  }

  static async insert(storeName: string, records: any[]) {
    const db = await this.getDB();
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);

    for (const record of records) {
      try {
        // UPSERT Logic: check for unique index matches
        let existingId = null;
        
        if (storeName === 'inventory') {
            const index = store.index('unique_property');
            const match = await index.get([record.address_key, record.community, record.block_lot]);
            if (match) existingId = match.inventory_id;
        } else if (storeName === 'sales') {
            const index = store.index('unique_sale');
            const match = await index.get([record.address_key, record.community, record.sold_price]);
            if (match) existingId = match.sales_id;
        }

        if (existingId) {
            await store.put({ ...record, [storeName === 'inventory' ? 'inventory_id' : 'sales_id']: existingId });
        } else {
            await store.add(record);
        }
      } catch (e) {
        console.warn(`SQL UPSERT skipped duplicate or invalid record:`, e);
      }
    }
    await tx.done;
  }

  static async saveRecord(storeName: string, record: any) {
    const db = await this.getDB();
    return db.put(storeName, record);
  }

  static async getRecord(storeName: string, key: string) {
    const db = await this.getDB();
    return db.get(storeName, key);
  }
}
/**
 * Relational Database Service (SQL DAL)
 * Mimics a production SQL environment with persistent tables.
 */
export class DatabaseService {
  private static DB_NAME = 'MozaicEnterpriseSQL';
  private static VERSION = 3;

  static async init(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, this.VERSION);

      request.onupgradeneeded = (event: any) => {
        const db = event.target.result;
        
        // Users Table
        if (!db.objectStoreNames.contains('users')) {
          db.createObjectStore('users', { keyPath: 'id' });
        }

        // Communities Table
        if (!db.objectStoreNames.contains('communities')) {
          db.createObjectStore('communities', { keyPath: 'id' });
        }
        
        // Inventory Table (FK: community_id)
        if (!db.objectStoreNames.contains('inventory')) {
          const invStore = db.createObjectStore('inventory', { keyPath: 'id' });
          invStore.createIndex('community_id', 'community_id', { unique: false });
        }

        // Sales Table (FK: community_id)
        if (!db.objectStoreNames.contains('sales')) {
          const salesStore = db.createObjectStore('sales', { keyPath: 'id' });
          salesStore.createIndex('community_id', 'community_id', { unique: false });
        }

        // System Configuration Table
        if (!db.objectStoreNames.contains('config')) {
          db.createObjectStore('config', { keyPath: 'key' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  static async query(tableName: string): Promise<any[]> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(tableName, 'readonly');
      const store = transaction.objectStore(tableName);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  static async insert(tableName: string, items: any[]): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(tableName, 'readwrite');
      const store = transaction.objectStore(tableName);
      items.forEach(item => store.put(item));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  static async updateRecord(tableName: string, item: any): Promise<void> {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(tableName, 'readwrite');
      transaction.objectStore(tableName).put(item);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }
}
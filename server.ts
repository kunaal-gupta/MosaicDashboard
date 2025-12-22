import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// PostgreSQL Connection Pool
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'mozaic_db',
  password: process.env.DB_PASSWORD || 'password',
  port: parseInt(process.env.DB_PORT || '5432'),
  connectionTimeoutMillis: 5000, // 5 second timeout
});

/**
 * Database Schema Initialization (Migrations)
 */
const initDb = async () => {
  try {
    const client = await pool.connect();
    console.log('Successfully connected to PostgreSQL.');
    
    try {
      console.log('Initiating Mozaic SQL Schema...');
      
      // 1. Inventory Table
      await client.query(`
        CREATE TABLE IF NOT EXISTS inventory (
          inventory_id SERIAL PRIMARY KEY,
          sales_status TEXT,
          block_lot TEXT,
          address_display TEXT,
          address_key TEXT NOT NULL,
          community TEXT NOT NULL,
          model TEXT,
          designer_interior TEXT,
          type TEXT,
          sqft INTEGER,
          beds INTEGER,
          baths DECIMAL,
          side_entry TEXT,
          landscaped TEXT,
          garage_type TEXT,
          reg_price TEXT,
          approx_possession TEXT,
          UNIQUE(address_key, community, block_lot)
        );
      `);

      // 2. Sales Table
      await client.query(`
        CREATE TABLE IF NOT EXISTS sales (
          sales_id SERIAL PRIMARY KEY,
          community TEXT NOT NULL,
          address_display TEXT,
          address_key TEXT NOT NULL,
          list_price TEXT,
          sold_price TEXT NOT NULL,
          days_on_market INTEGER,
          beds INTEGER,
          baths TEXT,
          size_sqft INTEGER,
          building_type TEXT,
          style TEXT,
          basement TEXT,
          separate_entrance TEXT,
          den_level TEXT,
          UNIQUE(address_key, community, sold_price)
        );
      `);

      // 3. Configuration Table (Branding)
      await client.query(`
        CREATE TABLE IF NOT EXISTS config (
          key TEXT PRIMARY KEY,
          value JSONB
        );
      `);

      // 4. Users Table
      await client.query(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          username TEXT UNIQUE,
          password TEXT,
          name TEXT,
          email TEXT,
          role TEXT,
          status TEXT,
          last_active TEXT,
          data JSONB
        );
      `);

      console.log('PostgreSQL Tables Verified.');
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('CRITICAL ERROR: Could not connect to PostgreSQL. Please check your DB credentials and ensure the service is running.');
    console.error(err);
  }
};

// --- API ROUTES ---

// GET: Inventory List
app.get('/api/inventory', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM inventory ORDER BY inventory_id ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Database query failed. Is PostgreSQL running?" });
  }
});

// GET: Sales List
app.get('/api/sales', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM sales ORDER BY sales_id ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST: Branding Configuration (Upsert)
app.post('/api/config/branding', async (req, res) => {
  try {
    await pool.query(
      'INSERT INTO config (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
      ['branding', req.body.value]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/config/branding', async (req, res) => {
  try {
    const result = await pool.query('SELECT value FROM config WHERE key = $1', ['branding']);
    res.json(result.rows[0] || { value: null });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET: Users
app.get('/api/users', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM users');
    res.json(result.rows.map(row => ({
      ...row,
      ...row.data, 
      lastActive: row.last_active
    })));
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST: Data Sync
app.post('/api/sync', async (req, res) => {
    const { inventory, sales, users } = req.body;
    try {
        if (users) {
            for (const u of users) {
                await pool.query(`
                    INSERT INTO users (id, username, password, name, email, role, status, last_active, data)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                    ON CONFLICT (id) DO UPDATE SET last_active = EXCLUDED.last_active
                `, [u.id, u.username, u.password, u.name, u.email, u.role, u.status, u.lastActive, u]);
            }
        }
        if (inventory) {
            for (const item of inventory) {
                await pool.query(`
                    INSERT INTO inventory (sales_status, block_lot, address_display, address_key, community, model, designer_interior, type, sqft, beds, baths, side_entry, landscaped, garage_type, reg_price, approx_possession)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
                    ON CONFLICT (address_key, community, block_lot) DO NOTHING
                `, [item.sales_status, item.block_lot, item.address_display, item.address_key, item.community, item.model, item.designer_interior, item.type, item.sqft, item.beds, item.baths, item.side_entry, item.landscaped, item.garage_type, item.reg_price, item.approx_possession]);
            }
        }
        if (sales) {
            for (const item of sales) {
                await pool.query(`
                    INSERT INTO sales (community, address_display, address_key, list_price, sold_price, days_on_market, beds, baths, size_sqft, building_type, style, basement, separate_entrance, den_level)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
                    ON CONFLICT (address_key, community, sold_price) DO NOTHING
                `, [item.community, item.address_display, item.address_key, item.list_price, item.sold_price, item.days_on_market, item.beds, item.baths, item.size_sqft, item.building_type, item.style, item.basement, item.separate_entrance, item.den_level]);
            }
        }
        res.json({ success: true, message: 'Sync complete' });
    } catch (err) {
        res.status(500).json({ error: (err as Error).message });
    }
});

const PORT = 3001;
app.listen(PORT, async () => {
  console.log(`Mozaic SQL Backend active at http://localhost:${PORT}`);
  await initDb();
});
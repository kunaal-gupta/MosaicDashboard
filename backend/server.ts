import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// SQL Connection Pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// --- SQL Schema Initialization ---
const initDb = async () => {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS communities (
        id TEXT PRIMARY KEY,
        name TEXT,
        inventory_count INTEGER,
        sold_count INTEGER,
        lat DOUBLE PRECISION,
        lng DOUBLE PRECISION,
        type TEXT,
        min_price TEXT
      );

      CREATE TABLE IF NOT EXISTS inventory (
        id TEXT PRIMARY KEY,
        community_id TEXT REFERENCES communities(id),
        status TEXT,
        address TEXT,
        model TEXT,
        price TEXT,
        sqft INTEGER,
        bed INTEGER,
        bath DOUBLE PRECISION,
        type TEXT,
        garage_type TEXT,
        possession TEXT,
        landscaped TEXT,
        side_entry TEXT,
        block_lot TEXT
      );

      CREATE TABLE IF NOT EXISTS sales (
        id TEXT PRIMARY KEY,
        community_id TEXT REFERENCES communities(id),
        address TEXT,
        sold_price TEXT,
        list_price TEXT,
        dom INTEGER,
        beds INTEGER,
        baths TEXT,
        sqft INTEGER,
        building_type TEXT,
        style TEXT,
        basement TEXT,
        separate_entrance TEXT
      );

      CREATE TABLE IF NOT EXISTS config (
        key TEXT PRIMARY KEY,
        value JSONB
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE,
        password TEXT,
        name TEXT,
        role TEXT,
        status TEXT,
        last_active TEXT
      );
    `);
  } finally {
    client.release();
  }
};

// --- API Endpoints ---

// Communities
app.get('/api/communities', async (req, res) => {
  const result = await pool.query('SELECT * FROM communities ORDER BY name ASC');
  res.json(result.rows);
});

// Inventory
app.get('/api/inventory', async (req, res) => {
  const result = await pool.query('SELECT * FROM inventory');
  res.json(result.rows);
});

app.post('/api/inventory/bulk', async (req, res) => {
  const { records } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const r of records) {
      await client.query(
        `INSERT INTO inventory (id, community_id, status, address, model, price, sqft, bed, bath, type, garage_type, possession) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, price = EXCLUDED.price`,
        [r.id, r.community_id, r.status, r.address, r.model, r.price, r.sqft, r.bed, r.bath, r.type, r.garage_type, r.possession]
      );
    }
    await client.query('COMMIT');
    res.sendStatus(200);
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json(e);
  } finally {
    client.release();
  }
});

// Sales
app.get('/api/sales', async (req, res) => {
  const result = await pool.query('SELECT * FROM sales');
  res.json(result.rows);
});

// Branding Config
app.get('/api/config/branding', async (req, res) => {
  const result = await pool.query('SELECT value FROM config WHERE key = $1', ['branding']);
  if (result.rows.length) res.json(result.rows[0].value);
  else res.status(404).send();
});

app.post('/api/config/branding', async (req, res) => {
  await pool.query(
    'INSERT INTO config (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
    ['branding', req.body]
  );
  res.sendStatus(200);
});

// Start Server
const PORT = process.env.PORT || 3001;
app.listen(PORT, async () => {
  await initDb();
  console.log(`Mozaic SQL Backend running on port ${PORT}`);
});
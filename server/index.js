import express from 'express';
import cors from 'cors';
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'mozaic_db',
  password: process.env.DB_PASSWORD || 'password',
  port: Number.parseInt(process.env.DB_PORT || '5432', 10),
  connectionTimeoutMillis: 5000,
});

/**
 * Database Schema Initialization (Migrations)
 * NOTE: Schema is fixed per requirements. We only ensure it exists.
 */
const initDb = async () => {
  try {
    const client = await pool.connect();
    console.log('Successfully connected to PostgreSQL.');

    await client.query(`
      CREATE EXTENSION IF NOT EXISTS "pgcrypto";
      SET search_path TO public;
    `);

    try {
      console.log('Initiating Mozaic SQL Schema...');

      await client.query(`
        CREATE TABLE IF NOT EXISTS public.properties (
          property_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          address TEXT NOT NULL,
          community TEXT,
          building_type TEXT,
          style TEXT,
          size_sqft NUMERIC,
          beds INT,
          baths NUMERIC,
          basement TEXT,
          side_entry BOOLEAN DEFAULT FALSE,
          separate_entrance BOOLEAN DEFAULT FALSE,
          garage_type TEXT,
          created_at TIMESTAMP DEFAULT now()
        );
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS public.listings (
          listing_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          property_id UUID NOT NULL
            REFERENCES public.properties(property_id)
            ON DELETE CASCADE,
          status TEXT NOT NULL,
          reg_price NUMERIC,
          list_price NUMERIC,
          approx_possession TEXT,
          list_date DATE,
          delist_date DATE,
          created_at TIMESTAMP DEFAULT now()
        );
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS public.sales (
          sale_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          listing_id UUID NOT NULL
            REFERENCES public.listings(listing_id)
            ON DELETE CASCADE,
          sold_price NUMERIC NOT NULL,
          sale_date DATE,
          days_on_market INT,
          created_at TIMESTAMP DEFAULT now()
        );
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS public.users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          full_name TEXT NOT NULL,
          phone_number TEXT,
          company TEXT,
          brokerage_name TEXT,
          access_role TEXT NOT NULL,
          professional_role TEXT,
          status TEXT NOT NULL DEFAULT 'Active',
          job_title TEXT,
          location TEXT,
          license_number TEXT NOT NULL,
          license_expiry DATE,
          internal_notes TEXT CHECK (char_length(internal_notes) <= 500),
          last_active TIMESTAMP,
          created_at TIMESTAMP DEFAULT now(),
          updated_at TIMESTAMP DEFAULT now()
        );
      `);

      console.log('✅ PostgreSQL Tables Verified.');
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(
      'CRITICAL ERROR: Could not connect to PostgreSQL. Please check your DB credentials and ensure the service is running.',
    );
    console.error(err);
  }
};

const app = express();
app.use(cors());
app.use(express.json());

const slugify = (value = '') =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');

const formatCurrency = (value) => {
  if (value === null || value === undefined) return '';
  const numberValue = Number(value);
  if (Number.isNaN(numberValue)) return '';
  return new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'CAD',
    maximumFractionDigits: 0,
  }).format(numberValue);
};

const toUserResponse = (row) => ({
  id: row.id,
  username: row.email,
  name: row.full_name,
  email: row.email,
  role: row.access_role,
  professionalRole: row.professional_role,
  status: row.status,
  lastActive: row.last_active ? new Date(row.last_active).toLocaleDateString() : 'Never',
  phone: row.phone_number || '',
  company: row.company || '',
  brokerageName: row.brokerage_name || '',
  title: row.job_title || '',
  location: row.location || '',
  licenseNumber: row.license_number || '',
  licenseExpiry: row.license_expiry ? row.license_expiry.toISOString().split('T')[0] : '',
  notes: row.internal_notes || '',
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/users', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM public.users ORDER BY created_at DESC');
    res.json(rows.map(toUserResponse));
  } catch (error) {
    console.error('Failed to load users', error);
    res.status(500).json({ error: 'Failed to load users' });
  }
});

app.post('/api/users', async (req, res) => {
  const user = req.body;
  try {
    const { rows } = await pool.query(
      `
        INSERT INTO public.users (
          email,
          password_hash,
          full_name,
          phone_number,
          company,
          brokerage_name,
          access_role,
          professional_role,
          status,
          job_title,
          location,
          license_number,
          license_expiry,
          internal_notes
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
        RETURNING *;
      `,
      [
        user.email,
        user.password || '',
        user.name,
        user.phone || null,
        user.company || null,
        user.brokerageName || null,
        user.role,
        user.professionalRole || null,
        user.status || 'Active',
        user.title || null,
        user.location || null,
        user.licenseNumber || '',
        user.licenseExpiry || null,
        user.notes || null,
      ],
    );
    res.status(201).json(toUserResponse(rows[0]));
  } catch (error) {
    console.error('Failed to create user', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

app.put('/api/users/:id', async (req, res) => {
  const user = req.body;
  try {
    const { rows } = await pool.query(
      `
        UPDATE public.users
        SET
          email = $1,
          password_hash = COALESCE(NULLIF($2, ''), password_hash),
          full_name = $3,
          phone_number = $4,
          company = $5,
          brokerage_name = $6,
          access_role = $7,
          professional_role = $8,
          status = $9,
          job_title = $10,
          location = $11,
          license_number = $12,
          license_expiry = $13,
          internal_notes = $14,
          updated_at = now()
        WHERE id = $15
        RETURNING *;
      `,
      [
        user.email,
        user.password || '',
        user.name,
        user.phone || null,
        user.company || null,
        user.brokerageName || null,
        user.role,
        user.professionalRole || null,
        user.status || 'Active',
        user.title || null,
        user.location || null,
        user.licenseNumber || '',
        user.licenseExpiry || null,
        user.notes || null,
        req.params.id,
      ],
    );
    res.json(toUserResponse(rows[0]));
  } catch (error) {
    console.error('Failed to update user', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const { rows } = await pool.query('SELECT * FROM public.users WHERE email = $1', [email]);
    const user = rows[0];
    if (!user || user.password_hash !== password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    await pool.query('UPDATE public.users SET last_active = now() WHERE id = $1', [user.id]);
    return res.json(toUserResponse(user));
  } catch (error) {
    console.error('Failed to authenticate user', error);
    return res.status(500).json({ error: 'Failed to authenticate user' });
  }
});

app.get('/api/inventory', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `
        SELECT
          properties.property_id,
          properties.address,
          properties.community,
          properties.building_type,
          properties.style,
          properties.size_sqft,
          properties.beds,
          properties.baths,
          properties.basement,
          properties.side_entry,
          properties.separate_entrance,
          properties.garage_type,
          listings.listing_id,
          listings.status,
          listings.reg_price,
          listings.list_price,
          listings.approx_possession
        FROM public.properties
        JOIN public.listings
          ON listings.property_id = properties.property_id
        ORDER BY listings.created_at DESC;
      `,
    );

    const data = rows.map((row) => ({
      id: row.listing_id,
      communityId: slugify(row.community || 'unknown'),
      communityName: row.community || 'Unknown',
      status: row.status,
      blockLot: row.property_id,
      address: row.address,
      model: row.building_type || row.style || '',
      interior: row.style || '',
      type: row.building_type || '',
      sqft: Number(row.size_sqft || 0),
      bed: Number(row.beds || 0),
      bath: Number(row.baths || 0),
      sideEntry: row.side_entry ? 'Yes' : 'No',
      basement: row.basement || '',
      separateEntrance: row.separate_entrance ? 'Yes' : 'No',
      garageType: row.garage_type || '',
      price: formatCurrency(row.list_price || row.reg_price),
      possession: row.approx_possession || '',
    }));

    res.json(data);
  } catch (error) {
    console.error('Failed to load inventory', error);
    res.status(500).json({ error: 'Failed to load inventory' });
  }
});

app.get('/api/sales', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `
        SELECT
          sales.sale_id,
          sales.sold_price,
          sales.sale_date,
          sales.days_on_market,
          listings.list_price,
          listings.reg_price,
          listings.listing_id,
          properties.address,
          properties.community,
          properties.size_sqft,
          properties.beds,
          properties.baths,
          properties.building_type,
          properties.style,
          properties.basement,
          properties.separate_entrance
        FROM public.sales
        JOIN public.listings
          ON listings.listing_id = sales.listing_id
        JOIN public.properties
          ON properties.property_id = listings.property_id
        ORDER BY sales.sale_date DESC NULLS LAST;
      `,
    );

    const data = rows.map((row) => ({
      id: row.sale_id,
      communityId: slugify(row.community || 'unknown'),
      communityName: row.community || 'Unknown',
      address: row.address,
      listPrice: formatCurrency(row.list_price || row.reg_price),
      soldPrice: formatCurrency(row.sold_price),
      dom: Number(row.days_on_market || 0),
      beds: Number(row.beds || 0),
      baths: row.baths ? row.baths.toString() : '',
      sqft: Number(row.size_sqft || 0),
      buildingType: row.building_type || '',
      style: row.style || '',
      basement: row.basement || '',
      separateEntrance: row.separate_entrance ? 'Yes' : 'No',
    }));

    res.json(data);
  } catch (error) {
    console.error('Failed to load sales', error);
    res.status(500).json({ error: 'Failed to load sales' });
  }
});

const hashToOffset = (value) => {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return (hash % 1000) / 10000;
};

app.get('/api/communities', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `
        SELECT
          properties.community,
          properties.building_type,
          listings.list_price,
          sales.sold_price
        FROM public.properties
        LEFT JOIN public.listings
          ON listings.property_id = properties.property_id
        LEFT JOIN public.sales
          ON sales.listing_id = listings.listing_id;
      `,
    );

    const centerLat = Number.parseFloat(process.env.COMMUNITY_CENTER_LAT || '53.5461');
    const centerLng = Number.parseFloat(process.env.COMMUNITY_CENTER_LNG || '-113.4938');

    const summary = new Map();
    rows.forEach((row) => {
      const name = row.community || 'Unknown';
      const id = slugify(name);
      if (!summary.has(id)) {
        summary.set(id, {
          id,
          name,
          inventoryCount: 0,
          soldCount: 0,
          minPrice: null,
          avgSoldPrice: null,
          type: row.building_type || 'Single Family',
          lat: centerLat + hashToOffset(id),
          lng: centerLng + hashToOffset(id.split('').reverse().join('')),
          soldPrices: [],
        });
      }
      const entry = summary.get(id);
      if (row.list_price) {
        entry.inventoryCount += 1;
        entry.minPrice = entry.minPrice ? Math.min(entry.minPrice, Number(row.list_price)) : Number(row.list_price);
      }
      if (row.sold_price) {
        entry.soldCount += 1;
        entry.soldPrices.push(Number(row.sold_price));
      }
    });

    const communities = Array.from(summary.values()).map((entry) => {
      const avg =
        entry.soldPrices.length > 0
          ? entry.soldPrices.reduce((sum, val) => sum + val, 0) / entry.soldPrices.length
          : null;
      return {
        id: entry.id,
        name: entry.name,
        inventoryCount: entry.inventoryCount,
        soldCount: entry.soldCount,
        lat: entry.lat,
        lng: entry.lng,
        minPrice: entry.minPrice ? formatCurrency(entry.minPrice) : '',
        avgSoldPrice: avg ? formatCurrency(avg) : '',
        type: entry.type,
      };
    });

    res.json(communities);
  } catch (error) {
    console.error('Failed to load communities', error);
    res.status(500).json({ error: 'Failed to load communities' });
  }
});

const port = Number.parseInt(process.env.PORT || '3001', 10);
initDb().then(() => {
  app.listen(port, () => {
    console.log(`API server listening on port ${port}`);
  });
});

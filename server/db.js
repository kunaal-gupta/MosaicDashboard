import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'mozaic_db',
  password: process.env.DB_PASSWORD || 'password',
  port: Number.parseInt(process.env.DB_PORT || '5432', 10),
  connectionTimeoutMillis: 5000,
});

/**
 * Database Schema Initialization (Migrations)
 */
export const initDb = async () => {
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
      'CRITICAL ERROR: Could not connect to PostgreSQL. Please check your DB credentials and ensure the service is running.'
    );
    console.error(err);
  }
};

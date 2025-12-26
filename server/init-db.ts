import pool from "./db.js";

const schemaStatements = [
  `CREATE EXTENSION IF NOT EXISTS pgcrypto;`,
  `CREATE TABLE IF NOT EXISTS public.properties (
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
  );`,
  `CREATE TABLE IF NOT EXISTS public.listings (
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
  );`,
  `CREATE TABLE IF NOT EXISTS public.sales (
    sale_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL
      REFERENCES public.listings(listing_id)
      ON DELETE CASCADE,
    sold_price NUMERIC NOT NULL,
    sale_date DATE,
    days_on_market INT,
    created_at TIMESTAMP DEFAULT now()
  );`,
  `CREATE TABLE IF NOT EXISTS public.users (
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
    license_number TEXT,
    license_expiry DATE,
    profile_photo TEXT,
    partner_id TEXT,
    persona TEXT,
    internal_notes TEXT CHECK (char_length(internal_notes) <= 500),
    last_active TIMESTAMP,
    created_at TIMESTAMP DEFAULT now(),
    updated_at TIMESTAMP DEFAULT now()
  );`,
  `ALTER TABLE public.users ALTER COLUMN license_number DROP NOT NULL;`,
  `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS profile_photo TEXT;`,
  `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS partner_id TEXT;`,
  `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS persona TEXT;`,
];

const run = async () => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const statement of schemaStatements) {
      await client.query(statement);
    }
    await client.query("COMMIT");
    console.log("Database schema initialized.");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Failed to initialize schema:", error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
};

run();

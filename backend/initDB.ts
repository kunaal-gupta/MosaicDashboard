import { pool } from './db.js';

const initDb = async () => {
  const client = await pool.connect();
  try {

    await client.query(`
      CREATE EXTENSION IF NOT EXISTS "pgcrypto";
      SET search_path TO public;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.users
      (
          userid            UUID PRIMARY KEY     DEFAULT gen_random_uuid(),

          email             TEXT UNIQUE NOT NULL,
          password_hash     TEXT        NOT NULL,

          full_name         TEXT        NOT NULL,
          phone_number      TEXT,

          company           TEXT,
          brokerage_name    TEXT,

          access_role       TEXT        NOT NULL,
          professional_role TEXT,
          status            TEXT        NOT NULL DEFAULT 'Active',

          job_title         TEXT,
          location          TEXT,
          license_number    TEXT        NOT NULL,
          license_expiry    DATE,

          internal_notes    TEXT CHECK (char_length(internal_notes) <= 500),
          last_active       TIMESTAMP,
          created_at        TIMESTAMP            DEFAULT now(),
          updated_at        TIMESTAMP            DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.agencies (
        agency_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
        company_name TEXT NOT NULL,
        website TEXT,
        company_phone TEXT,
    
        custom_domain TEXT UNIQUE,
    
        poc_user_id UUID
          REFERENCES public.users(userid)
          ON DELETE SET NULL,
    
        status TEXT DEFAULT 'Live',
        internal_notes TEXT,
    
        created_at TIMESTAMP DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.properties
      (
--        About Property
          property_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          property_builder      TEXT,
          
          year_built            INT,
          property_class        TEXT,
          building_type         TEXT,
          property_style        TEXT,
          
          community         TEXT NOT NULL,
          address           TEXT NOT NULL,
          occupancy         TEXT,
          condo_fees        NUMERIC(10, 2),
          
          c_dom             INT,
          flooring          TEXT,
          appliances_included        bool,
          jr_high_school    TEXT,
          sr_high_school    TEXT,

          garage_type       TEXT,
          beds              INT,
          baths             NUMERIC(3, 1),
          size              NUMERIC(10, 2),
          floors            INT,
          basement          TEXT,
          basement_dev      TEXT,
          separate_entrance BOOLEAN,
          possession        TEXT,
          landscaped        TEXT,
          den_level         TEXT,
          zero_lot_line     BOOLEAN,
          floor_plan_url   TEXT,
          added_date        TIMESTAMP        DEFAULT now(),

          unique (community, address)
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.transactions
      (
          transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          listing_id TEXT NOT NULL,
          property_id    UUID NOT NULL,
          status         TEXT NOT NULL CHECK (status IN ('Active', 'Pending', 'Sold', 'Expired')),
          dom            INT,
          
          mls_number       TEXT,
          mls_source        TEXT,
          UNIQUE (mls_number, mls_source),
          
          list_price     NUMERIC(12, 2),
          sold_price     NUMERIC(12, 2),
          sold_date      TIMESTAMP,
          updated_on     TIMESTAMP        DEFAULT now(),
    
          CONSTRAINT fk_transactions_property FOREIGN KEY (property_id)
          REFERENCES public.properties(property_id)
          ON DELETE CASCADE
      );
    `);


  } finally {
    client.release();
  }
};
export default initDb

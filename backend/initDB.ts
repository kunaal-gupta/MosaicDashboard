import { pool } from './db.js';

export const initDb = async () => {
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
      property_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      property_builder  TEXT,

      community         TEXT NOT NULL,
      address           TEXT NOT NULL,
      unique(community, address),
      garage_type       TEXT,
      beds              INT,
      baths             NUMERIC(3, 1),
      size              NUMERIC(10, 2),
      features          TEXT[],
      building_type     TEXT,
      floors            INT,
      basement          TEXT,
      separate_entrance BOOLEAN,
      possession        TEXT,
      landscaped        TEXT,
      den_level         TEXT,
      created_at        TIMESTAMP        DEFAULT now()
  );
`);


    await client.query(`
  CREATE TABLE IF NOT EXISTS public.transactions
  (
      transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

      property_id    UUID NOT NULL,
      status         TEXT NOT NULL CHECK (status IN ('Active', 'Pending', 'Sold', 'Unlisted', 'Expired')),
      days_on_market INT,
      
      mls_id            TEXT,
      mls_source        TEXT,
      UNIQUE (mls_id, mls_source),
      
      list_price     NUMERIC(12, 2),
      sold_price     NUMERIC(12, 2),
      updated_on     TIMESTAMP        DEFAULT now(),

      CONSTRAINT fk_transactions_property FOREIGN KEY (property_id)
      REFERENCES public.properties(property_id)
      ON DELETE CASCADE
  );
`);


// await client.query(`
//   CREATE TABLE IF NOT EXISTS public.agent_profiles (
//     profile_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
//
//     user_id UUID NOT NULL,
//     agency_id UUID NOT NULL,
//
//     bio TEXT,
//     headshot_url TEXT,
//
//     specialties TEXT[],
//     years_experience INT,
//
//     social_links JSONB,
//     status TEXT DEFAULT 'Active',
//
//     created_at TIMESTAMP DEFAULT now(),
//
//     CONSTRAINT fk_agent_profiles_user
//       FOREIGN KEY (user_id)
//       REFERENCES public.users(userid)
//       ON DELETE CASCADE,
//
//     CONSTRAINT fk_agent_profiles_agency
//       FOREIGN KEY (agency_id)
//       REFERENCES public.agencies(agency_id)
//       ON DELETE CASCADE,
//
//     CONSTRAINT uq_agent_profile_user UNIQUE (user_id)
//   );
// `);


  } finally {
    client.release();
  }
};

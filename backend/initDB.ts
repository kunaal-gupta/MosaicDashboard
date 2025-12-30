import { pool } from './db.js';

export const initDb = async () => {
  const client = await pool.connect();
  try {

    await client.query(`
      CREATE EXTENSION IF NOT EXISTS "pgcrypto";
      SET search_path TO public;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.users (
        userid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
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
  CREATE TABLE IF NOT EXISTS public.properties (
    property_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    agency_id UUID NOT NULL,
    agent_id UUID,

    status TEXT NOT NULL CHECK (status IN ('Active', 'Pending', 'Sold')),

    community TEXT NOT NULL,
    address TEXT NOT NULL,

    list_price NUMERIC(12,2),
    sold_price NUMERIC(12,2),
    days_on_market INT,

    beds INT,
    baths TEXT,
    sqft NUMERIC(10,2),

    building_type TEXT,
    style TEXT,
    basement TEXT,
    separate_entrance BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMP DEFAULT now(),

    CONSTRAINT fk_properties_agency
      FOREIGN KEY (agency_id)
      REFERENCES public.agencies(agency_id)
      ON DELETE CASCADE,

    CONSTRAINT fk_properties_agent
      FOREIGN KEY (agent_id)
      REFERENCES public.users(userid)
      ON DELETE SET NULL
  );
`);


    await client.query(`
  CREATE TABLE IF NOT EXISTS public.transactions (
    transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    property_id UUID NOT NULL,

    buyer_agent_id UUID,
    seller_agent_id UUID,

    sale_price NUMERIC(12,2) NOT NULL,
    commission NUMERIC(12,2),
    close_date DATE NOT NULL,

    created_at TIMESTAMP DEFAULT now(),

    CONSTRAINT fk_transactions_property
      FOREIGN KEY (property_id)
      REFERENCES public.properties(property_id)
      ON DELETE CASCADE,

    CONSTRAINT fk_transactions_buyer_agent
      FOREIGN KEY (buyer_agent_id)
      REFERENCES public.users(userid)
      ON DELETE SET NULL,

    CONSTRAINT fk_transactions_seller_agent
      FOREIGN KEY (seller_agent_id)
      REFERENCES public.users(userid)
      ON DELETE SET NULL
  );
`);


await client.query(`
  CREATE TABLE IF NOT EXISTS public.agent_profiles (
    profile_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL,
    agency_id UUID NOT NULL,

    bio TEXT,
    headshot_url TEXT,

    specialties TEXT[],
    years_experience INT,

    social_links JSONB,
    status TEXT DEFAULT 'Active',

    created_at TIMESTAMP DEFAULT now(),

    CONSTRAINT fk_agent_profiles_user
      FOREIGN KEY (user_id)
      REFERENCES public.users(userid)
      ON DELETE CASCADE,

    CONSTRAINT fk_agent_profiles_agency
      FOREIGN KEY (agency_id)
      REFERENCES public.agencies(agency_id)
      ON DELETE CASCADE,

    CONSTRAINT uq_agent_profile_user UNIQUE (user_id)
  );
`);



    console.log('✅ DB initialized');
  } finally {
    client.release();
  }
};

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
          userid            TEXT PRIMARY KEY,

          email             TEXT UNIQUE NOT NULL,

          full_name         TEXT        NOT NULL,
          phone_number      TEXT,

          company           TEXT,

          access_role       TEXT        NOT NULL,
          professional_role TEXT,
          status            TEXT        NOT NULL DEFAULT 'Active',

          job_title         TEXT,
          location          TEXT,
          license_number    TEXT       ,
          license_expiry    DATE,
          profile_photo     TEXT,
          company_banner    TEXT,
          internal_notes    TEXT CHECK (char_length(internal_notes) <= 500),
          last_active       TIMESTAMP,
          created_at        TIMESTAMP            DEFAULT now(),
          updated_at        TIMESTAMP            DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.agencies (
        agency_id TEXT PRIMARY KEY,

        company_name TEXT NOT NULL,
        email TEXT,
        website TEXT,
        company_phone TEXT,

        custom_domain TEXT UNIQUE,

        status TEXT DEFAULT 'Live',
        internal_notes TEXT,

        created_at TIMESTAMP DEFAULT now(),
        updated_at TIMESTAMP DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.properties
      (
--        About Property
          property_id           TEXT PRIMARY KEY,
              CHECK (property_id ~ '^P[0-9]{7}$'),

          property_builder      TEXT,
          
          year_built            INT,
          property_class        TEXT,
          building_type         TEXT,
          property_style        TEXT,
          block_lot             TEXT,
          community             TEXT NOT NULL,
          address               TEXT NOT NULL,
          occupancy             TEXT,
          condo_fees            NUMERIC(10, 2),
          
          c_dom                 INT,
          flooring              TEXT,
          appliances_included   bool,
          jr_high_school        TEXT,
          sr_high_school        TEXT,

          garage_type           TEXT,
          beds                  INT,
          baths                 NUMERIC(3, 1),
          size                  NUMERIC(10, 2),
          floors                INT,
          basement              TEXT,
          basement_dev          TEXT,
          separate_entrance     BOOLEAN,
          possession            TEXT,
          landscaped            TEXT,
          den_level             TEXT,
          zero_lot_line         BOOLEAN,
          floor_plan_url        TEXT,
          added_date            TIMESTAMP        DEFAULT now(),
          is_our_inventory      BOOLEAN,
      )
    `);

    await client.query(`
      ALTER TABLE public.properties
      DROP CONSTRAINT IF EXISTS properties_community_block_lot_key;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS login_otps (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT NOT NULL,
        otp_hash TEXT NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        used BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT now()
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_login_otps_email
      ON login_otps(email);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_login_otps_expires
      ON login_otps(expires_at);
    `);


    await client.query(`
      CREATE TABLE IF NOT EXISTS public.transactions
      (
          transaction_id  TEXT PRIMARY KEY,
          CHECK (transaction_id ~ '^T[0-9]{7}$'),
          property_id     TEXT NOT NULL,
          CHECK (property_id ~ '^P[0-9]{7}$'),
          status          TEXT NOT NULL CHECK (LOWER(status) IN ('active', 'pending', 'sold', 'expired')),
          dom             INT,
          
          mls_number      TEXT,
          mls_source      TEXT ,
          
          list_price      NUMERIC(12, 2),
          sold_price      NUMERIC(12, 2),
          sold_date       TIMESTAMP,
          updated_on      TIMESTAMP        DEFAULT now(),
    
          CONSTRAINT fk_transactions_property FOREIGN KEY (property_id)
          REFERENCES public.properties(property_id)
          ON DELETE CASCADE
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.report_download_logs
      (
          log_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          downloaded_at   TIMESTAMP NOT NULL DEFAULT now(),
          downloaded_by   TEXT NOT NULL REFERENCES public.users(userid) ON DELETE CASCADE,
          report_type     TEXT NOT NULL,
          file_name       TEXT NOT NULL,
          community       TEXT,
          property_count  INT NOT NULL DEFAULT 0,
          property_ids    TEXT[] NOT NULL DEFAULT '{}',
          details         JSONB NOT NULL DEFAULT '{}'::jsonb
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.user_favorites
      (
          favorite_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id          TEXT NOT NULL REFERENCES public.users(userid) ON DELETE CASCADE,
          property_id      TEXT NOT NULL REFERENCES public.properties(property_id) ON DELETE CASCADE,
          dashboard_type   TEXT NOT NULL CHECK (dashboard_type IN ('INVENTORY', 'ANALYTICS')),
          created_at       TIMESTAMP NOT NULL DEFAULT now(),
          UNIQUE (user_id, property_id, dashboard_type)
      );
    `);


    await client.query(`
      CREATE SEQUENCE IF NOT EXISTS public.property_id_seq START WITH 1 INCREMENT BY 1;
      CREATE SEQUENCE IF NOT EXISTS public.transaction_id_seq START WITH 1 INCREMENT BY 1;
    `);

    await client.query(`
      SELECT setval(
        'public.property_id_seq',
        GREATEST(
          COALESCE((SELECT MAX(SUBSTRING(property_id FROM 2)::INT) FROM public.properties), 0),
          COALESCE((SELECT last_value FROM public.property_id_seq), 0)
        )
      );

      SELECT setval(
        'public.transaction_id_seq',
        GREATEST(
          COALESCE((SELECT MAX(SUBSTRING(transaction_id FROM 2)::INT) FROM public.transactions), 0),
          COALESCE((SELECT last_value FROM public.transaction_id_seq), 0)
        )
      );
    `);

    await client.query(`
      ALTER TABLE public.properties
      ALTER COLUMN property_id SET DEFAULT ('P' || LPAD(nextval('public.property_id_seq')::TEXT, 7, '0'));

      ALTER TABLE public.transactions
      ALTER COLUMN transaction_id SET DEFAULT ('T' || LPAD(nextval('public.transaction_id_seq')::TEXT, 7, '0'));
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_user_favorites_user_id
      ON public.user_favorites(user_id);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_report_download_logs_downloaded_at
      ON public.report_download_logs(downloaded_at DESC);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_report_download_logs_downloaded_by
      ON public.report_download_logs(downloaded_by);
    `);


  } finally {
    client.release();
  }
};
export default initDb

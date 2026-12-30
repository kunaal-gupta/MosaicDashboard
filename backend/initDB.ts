import { FLOOR_PLAN_PDF_SCHEMA } from './services/floorPlanPdf.js';
import { BUILDING_TYPE_SCHEMA } from './services/buildingTypeSchema.js';
import { BUILDBASE_ANNOUNCEMENT_SCHEMA } from './services/buildbaseFailureAnnouncements.js';
import { ANONYMOUS_USAGE_SCHEMA } from './services/anonymousUsage.js';
import { AMENITY_SCHEMA } from './services/communityAmenities.js';
import { CLIENT_ACTIVITY_SCHEMA } from './services/clientActivitySchema.js';
import { CONSTRUCTION_STAGE_SCHEMA } from './services/constructionStageSchema.js';
import { pool } from './db.js';
import { FLOOR_PLAN_INTERIORS_SCHEMA } from './services/floorPlanInteriorsSchema.js';
import { ADMIN_NOTIFICATION_SCHEMA } from './services/adminNotificationSchema.js';
import { BASE44_SYNC_SCHEMA } from './services/base44SyncSchema.js';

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
      CREATE TABLE IF NOT EXISTS public.access_requests
      (
          request_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email             TEXT UNIQUE NOT NULL,
          full_name         TEXT NOT NULL,
          phone_number      TEXT NOT NULL,
          company           TEXT NOT NULL,
          professional_role TEXT NOT NULL,
          location          TEXT,
          profile_photo     TEXT,
          access_role       TEXT NOT NULL,
          status            TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Rejected')),
          reviewed_by       TEXT REFERENCES public.users(userid) ON DELETE SET NULL,
          reviewed_at       TIMESTAMP,
          rejection_reason  TEXT,
          created_at        TIMESTAMP NOT NULL DEFAULT now(),
          updated_at        TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    await client.query(`
      DELETE FROM public.access_requests
      WHERE status NOT IN ('Pending', 'Rejected');
    `);

    await client.query(`
      ALTER TABLE public.access_requests
      DROP CONSTRAINT IF EXISTS access_requests_status_check;

      ALTER TABLE public.access_requests
      DROP COLUMN IF EXISTS created_user_id;

      ALTER TABLE public.access_requests
      ADD CONSTRAINT access_requests_status_check
      CHECK (status IN ('Pending', 'Rejected'));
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
            property_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),


          property_builder      TEXT,
          
          year_built            INT,
          property_class        TEXT,
          building_type         TEXT,
          property_style        TEXT,
          model                 TEXT,
          block_lot             TEXT,
          legal_plan            TEXT             NOT NULL DEFAULT '',
          community             TEXT NOT NULL,
          address               TEXT NOT NULL,
          occupancy             TEXT,
          condo_fees            NUMERIC(10, 2),
          
          c_dom                 INT,
          dom                   INT,
          flooring              TEXT,
          interiors             TEXT,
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
          is_hidden             BOOLEAN          NOT NULL DEFAULT TRUE,
          visibility_override   BOOLEAN,


          unique (community, block_lot, legal_plan)
      )

    `);

    await client.query(`
      ALTER TABLE public.properties
      ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS visibility_override BOOLEAN;
    `);

    await client.query(`
      ALTER TABLE public.properties
      ADD COLUMN IF NOT EXISTS model TEXT;
    `);

    await client.query(`
      ALTER TABLE public.properties
      ADD COLUMN IF NOT EXISTS legal_plan TEXT NOT NULL DEFAULT '';
    `);

    await client.query(`
      ALTER TABLE public.properties
      ADD COLUMN IF NOT EXISTS dom INT;
    `);

    await client.query(`
      ALTER TABLE public.properties
      ADD COLUMN IF NOT EXISTS interiors TEXT;
    `);

    // await client.query(`
    //   ALTER TABLE public.properties
    //   DROP CONSTRAINT IF EXISTS properties_community_block_lot_key;
    // `);
    //
    // await client.query(`
    //   ALTER TABLE public.properties
    //   ADD CONSTRAINT properties_community_block_lot_legal_plan_key
    //   UNIQUE (community, block_lot, legal_plan);
    // `);

    // Migrate the former model_defaults table in place so existing floor-plan
    // configuration and document links are preserved during the rename.
    await client.query(`
      DO $$
      BEGIN
        IF to_regclass('public.floor_plans') IS NULL
          AND to_regclass('public.model_defaults') IS NOT NULL THEN
          ALTER TABLE public.model_defaults RENAME TO floor_plans;
        END IF;

        IF to_regclass('public.floor_plans') IS NOT NULL
          AND EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'floor_plans'
              AND column_name = 'model_default_id'
          ) THEN
          ALTER TABLE public.floor_plans RENAME COLUMN model_default_id TO floor_plan_id;
        END IF;

        IF to_regclass('public.floor_plans') IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'floor_plans'
              AND column_name = 'photo_urls'
          )
          AND NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'floor_plans'
              AND column_name = 'photo_paths'
          ) THEN
          ALTER TABLE public.floor_plans RENAME COLUMN photo_urls TO photo_paths;
        END IF;
      END $$;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.floor_plans (
        floor_plan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        model_type TEXT NOT NULL UNIQUE,
        beds INT,
        baths NUMERIC(3, 1),
        size NUMERIC(10, 2),
        flooring TEXT DEFAULT 'Carpet, Vinyl Plank',
        condo_fees NUMERIC(10, 2),
        garage_type TEXT,
        property_class TEXT,
        building_type TEXT,
        property_style TEXT,
        den_level TEXT,
        side_entry BOOLEAN,
        landscaped BOOLEAN,
        basement TEXT,
        zero_lot_line BOOLEAN,
        floor_plan_url TEXT,
        starting_price NUMERIC(12, 2),
        tour_3d_url TEXT,
        photo_paths JSONB NOT NULL DEFAULT '[]'::jsonb,
        floor_plan_pdf_path TEXT,
        floor_plan_pdf_name TEXT,
        created_at TIMESTAMP DEFAULT now(),
        updated_at TIMESTAMP DEFAULT now()
      );
    `);

    await client.query(`
      ALTER TABLE public.floor_plans
      ADD COLUMN IF NOT EXISTS builder TEXT,
      ADD COLUMN IF NOT EXISTS hidden_from_models BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS property_class TEXT,
      ADD COLUMN IF NOT EXISTS building_type TEXT,
      ADD COLUMN IF NOT EXISTS property_style TEXT,
      ADD COLUMN IF NOT EXISTS flooring TEXT DEFAULT 'Carpet, Vinyl Plank',
      ADD COLUMN IF NOT EXISTS condo_fees NUMERIC(10, 2),
      ADD COLUMN IF NOT EXISTS zero_lot_line BOOLEAN,
      ADD COLUMN IF NOT EXISTS floor_plan_url TEXT,
      ADD COLUMN IF NOT EXISTS starting_price NUMERIC(12, 2),
      ADD COLUMN IF NOT EXISTS tour_3d_url TEXT,
      ADD COLUMN IF NOT EXISTS photo_paths JSONB NOT NULL DEFAULT '[]'::jsonb;

      ALTER TABLE public.floor_plans
      DROP COLUMN IF EXISTS property_type;

      ALTER TABLE public.floor_plans
      ALTER COLUMN landscaped TYPE BOOLEAN
      USING CASE
        WHEN landscaped IS NULL THEN NULL
        WHEN LOWER(TRIM(landscaped::TEXT)) IN ('true', 't', '1', 'yes', 'y') THEN TRUE
        WHEN LOWER(TRIM(landscaped::TEXT)) IN ('false', 'f', '0', 'no', 'n') THEN FALSE
        ELSE NULL
      END;
    `);

    await client.query(FLOOR_PLAN_INTERIORS_SCHEMA);
    await client.query(FLOOR_PLAN_PDF_SCHEMA);

    await client.query(BASE44_SYNC_SCHEMA);
    await client.query(ADMIN_NOTIFICATION_SCHEMA);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_floor_plans_model_type
      ON public.floor_plans(LOWER(TRIM(model_type)));
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_properties_community
      ON public.properties(community);
    
      CREATE INDEX IF NOT EXISTS idx_properties_builder
      ON public.properties(property_builder);
    
      CREATE INDEX IF NOT EXISTS idx_properties_beds
      ON public.properties(beds);
    
      CREATE INDEX IF NOT EXISTS idx_properties_baths
      ON public.properties(baths);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.community_schools (
        school_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        community TEXT NOT NULL,
        school_type TEXT NOT NULL CHECK (school_type IN ('jr_high', 'sr_high')),
        school_name TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT now(),
        updated_at TIMESTAMP NOT NULL DEFAULT now(),
        UNIQUE (community, school_type, school_name)
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_community_schools_community
      ON public.community_schools(community);
    `);


    await client.query(`
      CREATE TABLE IF NOT EXISTS login_otps (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT NOT NULL,
        otp_hash TEXT NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        used BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT now()
      );
    `);

    // OTP timestamps were originally stored without a timezone even though
    // Node supplied UTC Date values. Normalize existing installations so OTP
    // expiry always uses the database clock and is independent of host timezone.
    await client.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'login_otps'
            AND column_name = 'expires_at'
            AND data_type = 'timestamp without time zone'
        ) THEN
          ALTER TABLE login_otps
            ALTER COLUMN expires_at TYPE TIMESTAMPTZ USING expires_at AT TIME ZONE 'UTC',
            ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';
        END IF;
      END $$;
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
      CREATE TABLE IF NOT EXISTS public.auth_sessions (
        session_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id          TEXT NOT NULL REFERENCES public.users(userid) ON DELETE CASCADE,
        login_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
        last_seen_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at       TIMESTAMPTZ NOT NULL,
        logout_at        TIMESTAMPTZ,
        logout_reason    TEXT,
        revoked_at       TIMESTAMPTZ,
        ip_address       TEXT,
        user_agent       TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_activity
        ON public.auth_sessions(user_id, last_seen_at DESC);
      CREATE INDEX IF NOT EXISTS idx_auth_sessions_active
        ON public.auth_sessions(user_id, expires_at, last_seen_at DESC)
        WHERE logout_at IS NULL AND revoked_at IS NULL;

      CREATE TABLE IF NOT EXISTS public.auth_events (
        event_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id          TEXT NOT NULL REFERENCES public.users(userid) ON DELETE CASCADE,
        session_id       UUID REFERENCES public.auth_sessions(session_id) ON DELETE SET NULL,
        event_type       TEXT NOT NULL CHECK (event_type IN ('LOGIN_SUCCESS', 'LOGOUT')),
        occurred_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
        ip_address       TEXT,
        user_agent       TEXT,
        metadata         JSONB NOT NULL DEFAULT '{}'::jsonb
      );

      ALTER TABLE public.auth_events
        ADD COLUMN IF NOT EXISTS event_category TEXT NOT NULL DEFAULT 'AUTHENTICATION';
      ALTER TABLE public.auth_events DROP CONSTRAINT IF EXISTS auth_events_event_category_check;
      ALTER TABLE public.auth_events ADD CONSTRAINT auth_events_event_category_check
        CHECK (event_category IN ('AUTHENTICATION', 'SECURITY'));

      CREATE INDEX IF NOT EXISTS idx_auth_events_user_time
        ON public.auth_events(user_id, occurred_at DESC);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.client_invites
      (
          invite_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          agent_id               TEXT NOT NULL REFERENCES public.users(userid) ON DELETE CASCADE,
          invite_email           TEXT NOT NULL UNIQUE,
          invite_token_hash      TEXT NOT NULL,
          client_name            TEXT,
          status                 TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REVOKED')),
          permissions            JSONB NOT NULL DEFAULT '{"inventoryAccess": true, "analyticsAccess": false, "inventoryCommunities": [], "analyticsCommunities": []}'::jsonb,
          accepted_at            TIMESTAMP,
          accepted_client_id     TEXT REFERENCES public.users(userid) ON DELETE SET NULL,
          created_at             TIMESTAMP NOT NULL DEFAULT now(),
          updated_at             TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    await client.query(`
      ALTER TABLE public.client_invites
      ADD COLUMN IF NOT EXISTS invite_access_role TEXT NOT NULL DEFAULT 'Builder/Client' CHECK (invite_access_role IN ('Agent', 'Builder/Client'));

      ALTER TABLE public.client_invites
      ADD COLUMN IF NOT EXISTS inviter_full_name TEXT;

      ALTER TABLE public.client_invites
      ADD COLUMN IF NOT EXISTS inviter_email TEXT;

      ALTER TABLE public.client_invites
      ADD COLUMN IF NOT EXISTS invite_company TEXT;
    `);

    await client.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'client_invites_status_check'
        ) THEN
          ALTER TABLE public.client_invites DROP CONSTRAINT client_invites_status_check;
        END IF;
      EXCEPTION
        WHEN undefined_object THEN NULL;
      END $$;

      ALTER TABLE public.client_invites
      ADD CONSTRAINT client_invites_status_check
      CHECK (status IN ('PENDING', 'ACCEPTED', 'REVOKED'));
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_client_invites_agent
      ON public.client_invites(agent_id, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_client_invites_email
      ON public.client_invites(LOWER(invite_email));
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.agent_client_access
      (
          relationship_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          agent_id               TEXT NOT NULL REFERENCES public.users(userid) ON DELETE CASCADE,
          client_id              TEXT NOT NULL REFERENCES public.users(userid) ON DELETE CASCADE,
          permissions            JSONB NOT NULL DEFAULT '{"inventoryAccess": true, "analyticsAccess": false, "inventoryCommunities": [], "analyticsCommunities": []}'::jsonb,
          source_invite_id       UUID REFERENCES public.client_invites(invite_id) ON DELETE SET NULL,
          status                 TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'REVOKED')),
          created_at             TIMESTAMP NOT NULL DEFAULT now(),
          updated_at             TIMESTAMP NOT NULL DEFAULT now(),
          UNIQUE (agent_id, client_id)
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_agent_client_access_agent
      ON public.agent_client_access(agent_id, status);

      CREATE INDEX IF NOT EXISTS idx_agent_client_access_client
      ON public.agent_client_access(client_id, status);
    `);


    await client.query(`
      CREATE TABLE IF NOT EXISTS public.transactions
      (
            transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            
            property_id UUID NOT NULL
            REFERENCES public.properties(property_id)
            ON DELETE CASCADE,
          
          status          TEXT NOT NULL CHECK (LOWER(status) IN ('active', 'pending', 'sold', 'expired')),
          dom             INT,
          
          mls_number      TEXT,
          mls_source      TEXT ,
          
          list_price      NUMERIC(12, 2),
          sold_price      NUMERIC(12, 2),
          sold_date       TIMESTAMP,
          updated_on      TIMESTAMP        DEFAULT now()
    
      );

    `);

    await client.query(`

        CREATE INDEX IF NOT EXISTS idx_transactions_property_id
        ON public.transactions(property_id);

        CREATE INDEX IF NOT EXISTS idx_transactions_status
        ON public.transactions(status);

        CREATE INDEX IF NOT EXISTS idx_transactions_sold_date
        ON public.transactions(sold_date);

    `);

    // Keep non-overridden listings on the safe default: no positive latest
    // list price means hidden. An explicit admin choice is never overwritten.
    await client.query(`
      UPDATE public.properties p
      SET is_hidden = COALESCE((
        SELECT latest.list_price IS NULL OR latest.list_price <= 0
        FROM public.transactions latest
        WHERE latest.property_id = p.property_id
        ORDER BY latest.updated_on DESC, latest.transaction_id DESC
        LIMIT 1
      ), TRUE)
      WHERE p.visibility_override IS NULL;
    `);

    await client.query(`
      CREATE OR REPLACE FUNCTION public.refresh_default_property_visibility()
      RETURNS TRIGGER AS $$
      DECLARE
        new_property_id UUID;
        old_property_id UUID;
      BEGIN
        IF TG_OP <> 'DELETE' THEN new_property_id := NEW.property_id; END IF;
        IF TG_OP <> 'INSERT' THEN old_property_id := OLD.property_id; END IF;
        UPDATE public.properties p
        SET is_hidden = COALESCE((
          SELECT latest.list_price IS NULL OR latest.list_price <= 0
          FROM public.transactions latest
          WHERE latest.property_id = p.property_id
          ORDER BY latest.updated_on DESC, latest.transaction_id DESC
          LIMIT 1
        ), TRUE)
        WHERE p.property_id IN (new_property_id, old_property_id)
          AND p.visibility_override IS NULL;
        RETURN NULL;
      END;
      $$ LANGUAGE plpgsql;

      DROP TRIGGER IF EXISTS transactions_refresh_property_visibility
        ON public.transactions;
      CREATE TRIGGER transactions_refresh_property_visibility
      AFTER INSERT OR UPDATE OR DELETE ON public.transactions
      FOR EACH ROW EXECUTE FUNCTION public.refresh_default_property_visibility();
    `);

    await client.query(CONSTRUCTION_STAGE_SCHEMA);
    await client.query(`
      ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS listing_notes TEXT;
      CREATE TABLE IF NOT EXISTS public.variance_sheet_import_log (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        file_name TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        imported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        added INTEGER NOT NULL,
        updated INTEGER NOT NULL,
        details JSONB NOT NULL
      );
      ALTER TABLE public.variance_sheet_import_log ADD COLUMN IF NOT EXISTS sold INTEGER NOT NULL DEFAULT 0;
    `);
    await client.query(BUILDING_TYPE_SCHEMA);

    // Rewrite properties saved by earlier BuildBase syncs during startup. This
    // runs before the server starts or any scheduled BuildBase sync is checked,
    // so legacy records do not depend on appearing in a future API response.
    await client.query(`
      UPDATE public.properties
      SET possession_buildbase = CASE LOWER(TRIM(possession_buildbase))
        WHEN 'quick possessions - homes ready immediately or within 6 months'
          THEN 'Ready now or within 6 months'
        WHEN 'under construction - homes ready within 6-12 months'
          THEN 'Expected possession in 6–12 months'
        WHEN 'under construction - homes ready within 12 months'
          THEN 'Expected possession within 12 months'
        ELSE possession_buildbase
      END
      WHERE LOWER(TRIM(property_builder)) = 'rohit homes'
        AND LOWER(TRIM(possession_buildbase)) IN (
          'quick possessions - homes ready immediately or within 6 months',
          'under construction - homes ready within 6-12 months',
          'under construction - homes ready within 12 months'
        )
        AND EXISTS (
          SELECT 1
          FROM public.transactions
          WHERE transactions.property_id = properties.property_id
            AND LOWER(TRIM(transactions.mls_source)) = 'buildbase api'
        );
    `);

    await client.query(`
      DO $$
      DECLARE
        current_fk RECORD;
      BEGIN
        FOR current_fk IN
          SELECT c.conname
          FROM pg_constraint c
          JOIN pg_class t ON t.oid = c.conrelid
          JOIN pg_namespace n ON n.oid = t.relnamespace
          JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
          WHERE n.nspname = 'public'
            AND t.relname = 'transactions'
            AND c.contype = 'f'
            AND a.attname = 'property_id'
        LOOP
          EXECUTE format('ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS %I', current_fk.conname);
        END LOOP;

        ALTER TABLE public.transactions
          ADD CONSTRAINT fk_transactions_property_id
          FOREIGN KEY (property_id)
          REFERENCES public.properties(property_id)
          ON DELETE CASCADE;
      EXCEPTION
        WHEN duplicate_object THEN
          NULL;
      END $$;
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
        property_id UUID NOT NULL REFERENCES public.properties(property_id) ON DELETE CASCADE,
          dashboard_type   TEXT NOT NULL CHECK (dashboard_type IN ('INVENTORY', 'ANALYTICS')),
          created_at       TIMESTAMP NOT NULL DEFAULT now(),
          UNIQUE (user_id, property_id, dashboard_type)
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_user_favorites_user_id
      ON public.user_favorites(user_id);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.user_hotlist_properties
      (
          hotlist_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id          TEXT NOT NULL REFERENCES public.users(userid) ON DELETE CASCADE,
          property_id      UUID NOT NULL REFERENCES public.properties(property_id) ON DELETE CASCADE,
          created_at       TIMESTAMP NOT NULL DEFAULT now(),
          UNIQUE (user_id, property_id)
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_user_hotlist_properties_user_id
      ON public.user_hotlist_properties(user_id);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.user_hotlist_share_links
      (
          user_id       TEXT PRIMARY KEY REFERENCES public.users(userid) ON DELETE CASCADE,
          share_token   UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
          created_at    TIMESTAMP NOT NULL DEFAULT now(),
          updated_at    TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.property_notes
      (
          id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          property_id     UUID NOT NULL REFERENCES public.properties(property_id) ON DELETE CASCADE,
          user_id         TEXT NOT NULL REFERENCES public.users(userid) ON DELETE CASCADE,
          note            TEXT NOT NULL,
          created_at      TIMESTAMP NOT NULL DEFAULT now(),
          updated_at      TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_property_notes_user_property
      ON public.property_notes(user_id, property_id, updated_at DESC);

      CREATE INDEX IF NOT EXISTS idx_property_notes_property_id
      ON public.property_notes(property_id);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_report_download_logs_downloaded_at
      ON public.report_download_logs(downloaded_at DESC);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_report_download_logs_downloaded_by
      ON public.report_download_logs(downloaded_by);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.buildbase_sync_events
      (
          event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          event_type TEXT NOT NULL,
          event_status TEXT NOT NULL DEFAULT 'Completed',
          user_id TEXT,
          user_email TEXT,
          user_role TEXT,
          details JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    // This is a standalone export table for external consumers. It deliberately
    // has no foreign keys or other database relationships to Mosaic tables.
    await client.query(`
      DROP TABLE IF EXISTS public.buildbase_api_listings;
      DROP TABLE IF EXISTS public.buildbase_api_snapshots;

      CREATE TABLE IF NOT EXISTS public.buildbase_inventory_export
      (
          property_id UUID PRIMARY KEY,
          property_builder TEXT,
          year_built INT,
          property_class TEXT,
          building_type TEXT,
          property_style TEXT,
          model TEXT,
          block_lot TEXT,
          legal_plan TEXT,
          community TEXT,
          address TEXT,
          occupancy TEXT,
          condo_fees NUMERIC(10, 2),
          c_dom INT,
          dom INT,
          flooring TEXT,
          interiors TEXT,
          appliances_included BOOLEAN,
          jr_high_school TEXT,
          sr_high_school TEXT,
          garage_type TEXT,
          beds INT,
          baths NUMERIC(3, 1),
          size NUMERIC(10, 2),
          floors INT,
          basement TEXT,
          basement_dev TEXT,
          separate_entrance BOOLEAN,
          possession TEXT,
          landscaped TEXT,
          den_level TEXT,
          zero_lot_line BOOLEAN,
          floor_plan_url TEXT,
          added_date TIMESTAMP,
          is_our_inventory BOOLEAN,
          status TEXT NOT NULL,
          list_price NUMERIC(12, 2),
          sold_price NUMERIC(12, 2),
          sold_date TIMESTAMP,
          updated_on TIMESTAMP,
          mls_source TEXT,
          synced_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE INDEX IF NOT EXISTS idx_buildbase_inventory_export_community
      ON public.buildbase_inventory_export(community);

      CREATE INDEX IF NOT EXISTS idx_buildbase_inventory_export_status
      ON public.buildbase_inventory_export(status);
    `);

    await client.query(`
      TRUNCATE TABLE public.buildbase_inventory_export;

  ALTER TABLE public.buildbase_inventory_export
    DROP CONSTRAINT IF EXISTS buildbase_inventory_export_builder_check,
    DROP CONSTRAINT IF EXISTS buildbase_inventory_export_owned_check,
    DROP CONSTRAINT IF EXISTS buildbase_inventory_export_source_check;


      INSERT INTO public.buildbase_inventory_export (
    property_id,
    property_builder,
    year_built,
    property_class,
    building_type,
    property_style,
    model,
    block_lot,
    legal_plan,
    community,
    address,
    occupancy,
    condo_fees,
    c_dom,
    dom,
    flooring,
    interiors,
    appliances_included,
    jr_high_school,
    sr_high_school,
    garage_type,
    beds,
    baths,
    size,
    floors,
    basement,
    basement_dev,
    separate_entrance,
    possession,
    landscaped,
    den_level,
    zero_lot_line,
    floor_plan_url,
    added_date,
    is_our_inventory,
    status,
    list_price,
    sold_price,
    sold_date,
    updated_on,
    mls_source,
    synced_at
)
SELECT
    p.property_id,
    p.property_builder,
    p.year_built,
    p.property_class,
    p.building_type,
    p.property_style,
    p.model,
    p.block_lot,
    p.legal_plan,
    p.community,
    p.address,
    p.occupancy,
    p.condo_fees,
    p.c_dom,
    p.dom,
    p.flooring,
    p.interiors,
    p.appliances_included,
    p.jr_high_school,
    p.sr_high_school,
    p.garage_type,
    p.beds,
    p.baths,
    p.size,
    p.floors,
    p.basement,
    p.basement_dev,
    p.separate_entrance,
    COALESCE(NULLIF(TRIM(p.possession), ''), NULLIF(TRIM(p.possession_buildbase), '')),
    p.landscaped,
    p.den_level,
    p.zero_lot_line,
    p.floor_plan_url,
    p.added_date,
    p.is_our_inventory,
    t.status,
    t.list_price,
    t.sold_price,
    t.sold_date,
    t.updated_on,
    t.mls_source,
    now()
FROM public.properties p
JOIN LATERAL (
    SELECT
        status,
        list_price,
        sold_price,
        sold_date,
        updated_on,
        mls_source
    FROM public.transactions
    WHERE property_id = p.property_id
    ORDER BY updated_on DESC, transaction_id DESC
    LIMIT 1
) t ON true
WHERE p.is_our_inventory IS TRUE;
        


    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.buildbase_sync_batches
      (
          batch_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          applied_at TIMESTAMP NOT NULL DEFAULT now(),
          applied_by_user_id TEXT,
          applied_by_email TEXT,
          summary JSONB NOT NULL DEFAULT '{}'::jsonb,
          rolled_back_at TIMESTAMP,
          rolled_back_by_user_id TEXT
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_buildbase_sync_events_created_at
      ON public.buildbase_sync_events(created_at DESC);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_buildbase_sync_batches_applied_at
      ON public.buildbase_sync_batches(applied_at DESC);
    `);


    await client.query(`
      ALTER TABLE public.buildbase_sync_batches
      DROP COLUMN IF EXISTS row_actions;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.buildbase_sync_schedule
      (
          schedule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          enabled BOOLEAN NOT NULL DEFAULT false,
          run_at_time TEXT NOT NULL DEFAULT '02:00',
          timezone TEXT NOT NULL DEFAULT 'America/Edmonton',
          last_run_at TIMESTAMP,
          last_status TEXT,
          last_error TEXT,
          updated_at TIMESTAMP NOT NULL DEFAULT now(),
          updated_by_user_id TEXT,
          updated_by_email TEXT
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.inquiry_email_settings
      (
          settings_id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (settings_id = 1),
          to_recipients TEXT[] NOT NULL DEFAULT ARRAY['technology@radarre.com']::TEXT[],
          cc_recipients TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
          bcc_recipients TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
          updated_at TIMESTAMP NOT NULL DEFAULT now(),
          updated_by_user_id TEXT,
          updated_by_email TEXT
      );

      INSERT INTO public.inquiry_email_settings (settings_id)
      VALUES (1)
      ON CONFLICT (settings_id) DO NOTHING;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.inventory_inquiries
      (
          inquiry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          full_name TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          preferred_contact TEXT NOT NULL,
          timeline TEXT NOT NULL,
          home_type TEXT NOT NULL,
          message TEXT NOT NULL,
          property_id TEXT,
          property_address TEXT NOT NULL,
          property_community TEXT,
          property_model TEXT,
          property_list_price NUMERIC(14, 2),
          property_building_type TEXT,
          property_style TEXT,
          property_beds TEXT,
          property_baths TEXT,
          property_size TEXT,
          property_possession TEXT,
          email_delivery_status TEXT NOT NULL DEFAULT 'Pending'
            CHECK (email_delivery_status IN ('Pending', 'Sent', 'Failed')),
          email_delivery_error TEXT,
          submitted_at TIMESTAMP NOT NULL DEFAULT now(),
          email_sent_at TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_inventory_inquiries_submitted_at
      ON public.inventory_inquiries(submitted_at DESC);

      CREATE INDEX IF NOT EXISTS idx_inventory_inquiries_email
      ON public.inventory_inquiries(LOWER(email));
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.announcements (
        announcement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        display TEXT NOT NULL CHECK (display IN ('banner', 'ticker', 'popup')),
        frequency TEXT NOT NULL CHECK (frequency IN ('always', 'once_per_session', 'once_per_day')),
        starts_at TIMESTAMPTZ NOT NULL,
        expires_at TIMESTAMPTZ,
        pages TEXT[] NOT NULL DEFAULT ARRAY['all']::TEXT[],
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by TEXT REFERENCES public.users(userid) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CHECK (expires_at IS NULL OR expires_at > starts_at)
      );
      CREATE INDEX IF NOT EXISTS idx_announcements_schedule
      ON public.announcements(is_active, starts_at, expires_at);
    `);
    await client.query(BUILDBASE_ANNOUNCEMENT_SCHEMA);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.nhe_api_call_logs (
        call_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        status_code INTEGER NOT NULL,
        response_count INTEGER,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        caller_ip TEXT,
        user_agent TEXT,
        error_message TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_nhe_api_call_logs_requested_at
      ON public.nhe_api_call_logs(requested_at DESC);

      CREATE TABLE IF NOT EXISTS public.nhe_api_last_response (
        snapshot_id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (snapshot_id = 1),
        call_id UUID REFERENCES public.nhe_api_call_logs(call_id) ON DELETE SET NULL,
        requested_at TIMESTAMPTZ NOT NULL,
        response_count INTEGER NOT NULL,
        response_data JSONB NOT NULL
      );
    `);


    await client.query(CLIENT_ACTIVITY_SCHEMA);
    await client.query(ANONYMOUS_USAGE_SCHEMA);
    await client.query(AMENITY_SCHEMA);

  } finally {
    client.release();
  }
};
export default initDb

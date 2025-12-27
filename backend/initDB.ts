import { pool } from './db';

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
        access_role TEXT NOT NULL,
        license_number TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.agencies (
        agency_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_name TEXT NOT NULL,
        poc_user_id UUID REFERENCES public.users(userid) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT now()
      );
    `);

    console.log('✅ DB initialized');
  } finally {
    client.release();
  }
};

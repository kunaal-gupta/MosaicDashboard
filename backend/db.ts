import { Pool } from 'pg';

const isProd = process.env.NODE_ENV === 'production';

export const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,

  ssl: isProd
    ? { rejectUnauthorized: false } // AWS RDS
    : false,                         // Local Postgres
});

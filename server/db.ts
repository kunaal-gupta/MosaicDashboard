import dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config();

const pool = new Pool({
  user: process.env.DB_USER || "postgres",
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "mozaic_db",
  password: process.env.DB_PASSWORD || "password",
  port: Number.parseInt(process.env.DB_PORT || "5432", 10),
  connectionTimeoutMillis: 5000,
  ssl: process.env.DB_SSLMODE === "require" ? { rejectUnauthorized: false } : undefined,
});

export const query = (text: string, params?: Array<string | number | boolean | null>) => {
  return pool.query(text, params);
};

export const getClient = () => pool.connect();

export default pool;

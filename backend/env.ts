// src/env.ts
import dotenv from 'dotenv';
import path from 'path';

// Decide env
const NODE_ENV = process.env.NODE_ENV || 'development';

// Pick env file
const envFile =
  NODE_ENV === 'production'
    ? '.env.production'
    : '.env.development';

// Load from PROJECT ROOT (not dist!)
dotenv.config({
  path: path.resolve(process.cwd(), envFile),
});

console.log(`🟢 Loaded env file: ${envFile}`);

// --- hard fail if critical env missing ---
const requiredVars = [
  'JWT_SECRET',
  'FRONTEND_URL',
];

for (const key of requiredVars) {
  if (!process.env[key]) {
    console.error(`❌ Missing required env var: ${key}`);
    process.exit(1);
  }
}

// src/env.ts
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Decide env
const NODE_ENV = process.env.NODE_ENV || 'development';

// Pick env file
const envFile =
  NODE_ENV === 'production'
    ? '.env.production'
    : '.env.development';

// Resolve relative to the backend package rather than the process working
// directory. Production process managers can launch dist/server.js from the
// repository root, which previously selected the frontend env file and left
// backend-only values (including the BuildBase credentials) undefined.
const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendDirectory = path.basename(moduleDirectory) === 'dist'
  ? path.dirname(moduleDirectory)
  : moduleDirectory;
const envPath = path.join(backendDirectory, envFile);

dotenv.config({
  path: envPath,
});

console.log(`🟢 Loaded env file: ${envPath}`);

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

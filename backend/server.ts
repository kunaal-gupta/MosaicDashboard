import './env.js';

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';


// --- resolve env file ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envFile =
  process.env.NODE_ENV === 'production'
    ? '.env.production'
    : '.env.development';

dotenv.config({
  path: path.resolve(__dirname, envFile),
});

console.log(`🟢 Loaded env: ${envFile}`);

import express from 'express';
import cors from 'cors';

import initDb from './initDB.js';
import authRoutes from './routes/authRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import userRoutes from './routes/usersRoutes.js';
import { cleanupExpiredOtps } from './services/otpCleanup.js';


// --- server ---
const startServer = async () => {
  try {
    await initDb();
    console.log('✅ DB initialized');

    const app = express();

    app.use(cors({
      origin:
        process.env.NODE_ENV === 'production'
          ? ['https://radarr.tech']
          : '*',
    }));


    app.use(express.json());
    app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

    app.get('/api/health', (_req, res) => {
      res.json({ status: 'ok', env: envFile });
    });

    app.use('/api/auth', authRoutes);
    app.use('/api/inventory', inventoryRoutes);
    app.use('/api/users', userRoutes);

    const PORT = Number(process.env.PORT || 3001);

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🔥 SERVER LISTENING ON ${PORT}`);
      cleanupExpiredOtps();
      setInterval(cleanupExpiredOtps, 60 * 60 * 1000);
    });

  } catch (err) {
    console.error('❌ Server startup failed:', err);
    process.exit(1);
  }
};

startServer();

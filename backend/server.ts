import dotenv from 'dotenv';
dotenv.config();
import path from 'path';


import express from 'express';
import cors from 'cors';

import initDb from './initDB.js';
import authRoutes from './routes/authRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import userRoutes from './routes/usersRoutes.js';
import { cleanupExpiredOtps } from './services/otpCleanup.js';

const startServer = async () => {
  try {
    await initDb();
    console.log('✅ DB initialized');

    const app = express();

    app.use(cors({
      origin: 'http://localhost:3000',
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
    }));

    app.use(express.json());
    app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

    app.use('/api/auth', authRoutes);
    app.use('/api/inventory', inventoryRoutes);
    app.use('/api/users', userRoutes);
    app.use('/uploads', express.static('uploads'));

    app.listen(3001, () => {
      console.log('🔥 SERVER LISTENING ON 3001');

      // 🧹 Run once on startup
      cleanupExpiredOtps();

      // ⏱ Run every hour
      setInterval(cleanupExpiredOtps, 60 * 60 * 1000);
    });

  } catch (err) {
    console.error('❌ Server startup failed:', err);
    process.exit(1);
  }
};

startServer();

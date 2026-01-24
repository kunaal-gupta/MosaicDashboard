import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// ✅ ESM replacement for __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


dotenv.config({
  path: path.resolve(__dirname, '../.env'),
});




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
        origin: '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
    }));

    app.use(express.json());
    app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

    app.use('/api/auth', authRoutes);
    app.use('/api/inventory', inventoryRoutes);
    app.use('/api/users', userRoutes);
    app.use('/uploads', express.static('uploads'));

    const PORT = Number(process.env.PORT || 3001);

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🔥 SERVER LISTENING ON ${PORT}`);

      // 🧹 Run once on startup
      cleanupExpiredOtps();

      // ⏱ Run every hour
      setInterval(cleanupExpiredOtps, 60 * 60 * 1000);
    });
    app.get('/api/health', (_req, res) => {
      res.json({ status: 'ok' });
    });


  } catch (err) {
    console.error('❌ Server startup failed:', err);
    process.exit(1);
  }
};

startServer();

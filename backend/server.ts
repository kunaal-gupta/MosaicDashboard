import express from 'express';
import cors from 'cors';
import { initDb } from '@/backend/initDB.ts';
import authRoutes from '@/backend/routes/authRoutes.ts';
import { seedInventory } from '../seedInventory.ts';
import inventoryRoutes from "@/backend/routes/inventoryRoutes.ts";

const startServer = async () => {
  try {
    await initDb();
    await seedInventory(); // ⚠️ run once only
    console.log('✅ DB initialized');

    const app = express();

    app.use(cors({
      origin: 'http://localhost:3000',
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type'],
    }));

    app.use(express.json());

    app.use('/api/auth', authRoutes);
    app.use('/api/inventory', inventoryRoutes);

    app.listen(3001, () => {
      console.log('🔥 SERVER LISTENING ON 3001');
    });

  } catch (err) {
    console.error('❌ Server startup failed:', err);
    process.exit(1); // hard fail is correct
  }
};

startServer();

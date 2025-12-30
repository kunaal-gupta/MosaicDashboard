import cors from 'cors';

console.log('🔥 SERVER STARTING');

import express from 'express';
import authRoutes from "@/backend/routes/authRoutes.ts";

const app = express();

// 🔴 MUST be before routes
app.use(cors({
  origin: 'http://localhost:3000',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type'],
}));

app.use(express.json());   // 🔴 MUST be before routes

app.use('/api/auth', authRoutes);


app.listen(3001, () => {
  console.log('🔥 SERVER LISTENING ON 3001');
});

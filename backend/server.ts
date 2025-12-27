import express from 'express';
import cors from 'cors';
import { initDb } from './initDB.ts';
import userRoutes from './routes/users.ts';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/users', userRoutes);

const PORT = 3001;
app.listen(PORT, async () => {
  console.log(`Mozaic backend running on ${PORT}`);
  await initDb();
});

import express from 'express';
import { login } from '../services/authService.js';

const router = express.Router();

router.post('/login', async (req, res) => {
  console.log('Received login request');
  console.log(req.body)
    const { email, password } = req.body;
  console.log('Auth login attempt for:', email);
  try {
    const user = await login(email, password);
    res.json(user); // later: attach JWT
  } catch (err) {
    res.status(401).json({ message: 'Invalid credentials' });
  }
});

export default router;

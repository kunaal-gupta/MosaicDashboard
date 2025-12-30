import express from 'express';
import { login } from '../services/authService.js';
import {signToken, verifyToken} from '../util/jwt';

const router = express.Router();

router.post('/login', async (req, res) => {

  const { email, password } = req.body;
  try {
    const user = await login(email, password);
    const token = signToken({
      userid: user.userid,
      role: user.role,
    });

    res.json({user, token,}); // later: attach JWT
  } catch (err) {
    console.error('LOGIN ERROR:', err);
  }
});

router.get('/me', (req, res) => {
  try {
    const auth = req.headers.authorization;
    if (!auth) return res.status(401).json(null);

    const token = auth.split(' ')[1];
    const decoded = verifyToken(token);

    res.json(decoded); // userid + role
  } catch {
    res.status(401).json(null);
  }
});

export default router;

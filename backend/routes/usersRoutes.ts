import { Router } from 'express';
import { UserService } from '../services/userService.ts';

const router = Router();

router.get('/', async (_req, res) => {
  const users = await UserService.list();
  res.json(users);
});

router.post('/', async (req, res) => {
  const user = await UserService.create(req.body);
  res.status(201).json(user);
});

router.put('/:id', async (req, res) => {
  const user = await UserService.update(req.params.id, req.body);
  res.json(user);
});

export default router;

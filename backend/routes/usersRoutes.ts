import { Router } from 'express';
import { UserService } from '../services/userService.ts';

const router = Router();

router.get('/', async (_req, res) => {
  const users = await UserService.list();
  res.json(users);
});

router.post('/', async (req, res) => {
  try {
    const user = await UserService.create(req.body);
    res.status(201).json(user);
  } catch (err: any) {
    if (err.message === 'Email already exists') {
      return res.status(409).json({
        code: 'EMAIL_EXISTS',
        message: 'A user with this email already exists.',
      });
    }

    console.error(err);
    res.status(500).json({ message: 'Internal server error' });
  }
});


router.put('/:id', async (req, res) => {
  const user = await UserService.update(req.params.id, req.body);
  res.json(user);
});

export default router;

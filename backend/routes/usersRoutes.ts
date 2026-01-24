import { Router } from 'express';
import { upload } from '../middleware/upload.js';
import { UserService } from '../services/userService.js';


const router = Router();

/* ✅ GET USERS (MISSING) */
router.get('/', async (_req, res) => {
  const users = await UserService.list();
  res.json(users);
});



/* CREATE USER */
router.post('/', upload.single('profilePhoto'), async (req, res) => {
  try {
    const profilePhotoUrl = req.file
      ? `/uploads/users/${req.file.filename}`
      : null;

    const user = await UserService.create({
      ...req.body,
      profilePhoto: profilePhotoUrl,
    });

    res.status(201).json(user);
  } catch (err: any) {
    if (err.message === 'Email already exists') {
      return res.status(409).json({
        code: 'EMAIL_EXISTS',
        message: 'A user with this email already exists.',
      });
    }
    res.status(500).json({ message: 'Internal server error' });
  }
});

/* UPDATE USER */
router.put('/:id', upload.single('profilePhoto'), async (req, res) => {
  try {
    const profilePhotoUrl = req.file
      ? `/uploads/users/${req.file.filename}`
      : undefined;

    const user = await UserService.update(String(req.params.id), {

      ...req.body,
      profilePhoto: profilePhotoUrl,
    });

    res.json(user);
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

/* DELETE USER */
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Optional safety checks
    if (id === req.user?.id) {
      return res.status(400).json({
        message: 'You cannot delete your own account',
      });
    }

    await UserService.delete(id);

    res.status(204).send(); // ✅ No content
  } catch (err: any) {
    console.error('DELETE USER ERROR:', err);
    res.status(500).json({ message: 'Failed to delete user' });
  }
});

export default router;

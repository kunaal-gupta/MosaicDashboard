import { Router } from 'express';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { PropertyService } from '../services/propertyService.js';

const router = Router();
// Only the admin panel uses these routes; public listings come from /api/inventory.
router.use(requireAuth, requireSuperAdmin);

router.get('/', async (_req, res) => {
  try {
    const properties = await PropertyService.list();
    res.json(properties);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch properties' });
  }
});

router.post('/', async (req, res) => {
  try {
    const property = await PropertyService.create(req.body);
    res.status(201).json(property);
  } catch (err: any) {
    console.error(err);
    const message = err.message ?? 'Failed to create property';
    if (message.includes('required') || message.includes('format')) {
      return res.status(400).json({ message });
    }
    if (message.includes('already exists')) {
      return res.status(409).json({ message });
    }
    res.status(500).json({ message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const property = await PropertyService.update(String(req.params.id), req.body);
    res.json(property);
  } catch (err: any) {
    console.error(err);
    const message = err.message ?? 'Failed to update property';
    if (message.includes('not found')) {
      return res.status(404).json({ message });
    }
    if (message.includes('required')) {
      return res.status(400).json({ message });
    }
    if (message.includes('already exists')) {
      return res.status(409).json({ message });
    }
    res.status(500).json({ message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await PropertyService.delete(String(req.params.id));
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete property' });
  }
});

export default router;

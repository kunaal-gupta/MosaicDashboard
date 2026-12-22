import { Router } from 'express';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { TransactionService } from '../services/transactionService.js';

const router = Router();
// Only the admin panel uses these routes; public listings come from /api/inventory.
router.use(requireAuth, requireSuperAdmin);

router.get('/', async (_req, res) => {
  try {
    const transactions = await TransactionService.list();
    res.json(transactions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch transactions' });
  }
});

router.post('/', async (req, res) => {
  try {
    const transaction = await TransactionService.create(req.body);
    res.status(201).json(transaction);
  } catch (err: any) {
    console.error(err);
    const message = err.message ?? 'Failed to create transaction';
    if (message.includes('Construction Stage') || message.includes('required')) {
      return res.status(400).json({ message });
    }
    if (message.includes('exists')) {
      return res.status(409).json({ message });
    }
    if (message.includes('Construction Stage')) return res.status(400).json({ message });
    if (message.includes('not found')) {
      return res.status(404).json({ message });
    }
    res.status(500).json({ message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const transaction = await TransactionService.update(String(req.params.id), req.body);
    res.json(transaction);
  } catch (err: any) {
    console.error(err);
    const message = err.message ?? 'Failed to update transaction';
    if (message.includes('Construction Stage')) return res.status(400).json({ message });
    if (message.includes('not found')) {
      return res.status(404).json({ message });
    }
    res.status(500).json({ message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await TransactionService.delete(String(req.params.id));
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete transaction' });
  }
});

export default router;

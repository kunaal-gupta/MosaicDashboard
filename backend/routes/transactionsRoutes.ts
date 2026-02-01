import { Router } from 'express';
import { TransactionService } from '../services/transactionService.js';

const router = Router();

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
    res.status(500).json({ message: err.message ?? 'Failed to create transaction' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const transaction = await TransactionService.createFromExisting(String(req.params.id), req.body);
    res.json(transaction);
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ message: err.message ?? 'Failed to update transaction' });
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

import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { PropertyNoteRepo } from '../repos/propertyNoteRepo.js';

const router = express.Router();

const getStringParam = (value: unknown) => {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
};

router.get('/', requireAuth, async (req, res) => {
  const propertyId = getStringParam(req.query.propertyId);
  const rows = await PropertyNoteRepo.listForViewer(req.user!.id, req.user!.role === 'SuperAdmin', propertyId);
  res.json(rows);
});

router.post('/', requireAuth, async (req, res) => {
  const { propertyId, note } = req.body ?? {};
  const cleanNote = typeof note === 'string' ? note.trim() : '';

  if (!propertyId || typeof propertyId !== 'string') {
    return res.status(400).json({ error: 'propertyId is required' });
  }

  if (!cleanNote) {
    return res.status(400).json({ error: 'note is required' });
  }

  const row = await PropertyNoteRepo.create(req.user!.id, propertyId, cleanNote);
  res.status(201).json(row);
});

router.put('/:noteId', requireAuth, async (req, res) => {
  const noteId = getStringParam(req.params.noteId);
  const cleanNote = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

  if (!noteId) {
    return res.status(400).json({ error: 'Valid noteId is required' });
  }

  if (!cleanNote) {
    return res.status(400).json({ error: 'note is required' });
  }

  const row = await PropertyNoteRepo.update(req.user!.id, noteId, cleanNote);
  if (!row) {
    return res.status(404).json({ error: 'Note not found' });
  }

  res.json(row);
});

router.delete('/:noteId', requireAuth, async (req, res) => {
  const noteId = getStringParam(req.params.noteId);

  if (!noteId) {
    return res.status(400).json({ error: 'Valid noteId is required' });
  }

  const removed = await PropertyNoteRepo.remove(req.user!.id, noteId);
  if (!removed) {
    return res.status(404).json({ error: 'Note not found' });
  }

  res.status(204).send();
});

export default router;

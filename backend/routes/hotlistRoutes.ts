import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { HotlistRepo } from '../repos/hotlistRepo.js';

const router = express.Router();

router.get('/shared/:shareToken', async (req, res) => {
  const shareToken = String(req.params.shareToken || '');
  if (!/^[0-9a-f-]{36}$/i.test(shareToken)) return res.status(404).json({ error: 'Shared hotlist not found' });
  const shared = await HotlistRepo.getSharedHotlist(shareToken);
  if (!shared) return res.status(404).json({ error: 'Shared hotlist not found' });
  res.json(shared);
});

router.post('/share', requireAuth, async (req, res) => {
  if (!['Agent', 'SuperAdmin'].includes(req.user?.role || '')) {
    return res.status(403).json({ error: 'Only agents and superadmins can share hotlists' });
  }
  const link = await HotlistRepo.replaceShareLink(req.user!.id);
  res.status(201).json(link);
});

router.get('/', requireAuth, async (req, res) => {
  const rows = await HotlistRepo.listByUser(req.user!.id);
  res.json(rows);
});

router.post('/', requireAuth, async (req, res) => {
  const { propertyId } = req.body ?? {};

  if (!propertyId || typeof propertyId !== 'string') {
    return res.status(400).json({ error: 'propertyId is required' });
  }

  await HotlistRepo.add(req.user!.id, propertyId);
  res.status(201).json({ success: true });
});

router.delete('/:propertyId', requireAuth, async (req, res) => {
  const propertyIdRaw = req.params.propertyId;

  const propertyId =
    typeof propertyIdRaw === 'string'
      ? propertyIdRaw
      : Array.isArray(propertyIdRaw)
      ? propertyIdRaw[0]
      : undefined;

  if (!propertyId) {
    return res.status(400).json({ error: 'Valid propertyId is required' });
  }

  await HotlistRepo.remove(req.user!.id, propertyId);
  res.status(204).send();
});

export default router;

import { recordClientActivity } from '../services/clientActivity.js';
import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { HotlistRepo } from '../repos/hotlistRepo.js';
import { pool } from '../db.js';
import { sendHotlistEmail } from '../services/emailService.js';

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
  const link = req.body?.regenerate
    ? await HotlistRepo.replaceShareLink(req.user!.id)
    : await HotlistRepo.getOrCreateShareLink(req.user!.id);
  res.status(201).json(link);
});

router.post('/share/email', requireAuth, async (req, res) => {
  try {
    if (!['Agent', 'SuperAdmin'].includes(req.user?.role || '')) {
      return res.status(403).json({ error: 'Only agents and superadmins can share hotlists' });
    }
    const to = String(req.body?.to || '').trim().toLowerCase();
    const shareToken = String(req.body?.shareToken || '');
    const note = String(req.body?.note || '').trim().slice(0, 1200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return res.status(400).json({ error: 'Enter a valid client email address' });
    if (!/^[0-9a-f-]{36}$/i.test(shareToken) || !(await HotlistRepo.shareTokenBelongsToUser(req.user!.id, shareToken))) {
      return res.status(400).json({ error: 'Create a valid hotlist link before sending' });
    }
    const { rows } = await pool.query('SELECT full_name, email FROM public.users WHERE userid = $1 LIMIT 1', [req.user!.id]);
    const sender = rows[0];
    if (!sender) return res.status(404).json({ error: 'Your Radar sender profile could not be found' });

    const requestOrigin = String(req.body?.origin || '').replace(/\/$/, '');
    const configuredOrigin = String(process.env.FRONTEND_URL || '').replace(/\/$/, '');
    const allowedOrigin = configuredOrigin || (/^https?:\/\/localhost(?::\d+)?$/.test(requestOrigin) ? requestOrigin : 'https://radarre.tech');
    await sendHotlistEmail({ to, hotlistUrl: `${allowedOrigin}/shared-hotlist/${shareToken}`, senderName: sender.full_name, senderEmail: sender.email, note });
    return res.json({ ok: true });
  } catch (error) {
    console.error('Hotlist email delivery failed:', error);
    return res.status(502).json({ error: 'Radar could not deliver the email. Please verify the client address and try again, or copy the link instead.' });
  }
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
  await recordClientActivity(pool,req.user!.id,req.user!.sessionId,{kind:'HOTLIST_ADDED',propertyId}).catch(error=>console.error('Client bookmark activity failed',error));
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
  await recordClientActivity(pool,req.user!.id,req.user!.sessionId,{kind:'HOTLIST_REMOVED',propertyId}).catch(error=>console.error('Client bookmark activity failed',error));
  res.status(204).send();
});

export default router;

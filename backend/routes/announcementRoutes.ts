import { Router, type Request, type Response } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';

import {
  announcementDisplays,
  announcementFrequencies,
  announcementPages,
  defaultBuildbaseAnnouncementTemplate,
  type BuildbaseAnnouncementTemplate,
} from '../shared/buildbaseAnnouncementTemplate.js';

const router = Router();
const selectFields = `announcement_id AS id, title, message, display, frequency, automation_key AS "automationKey",
  starts_at AS "startsAt", expires_at AS "expiresAt", pages, is_active AS "isActive",
  created_at AS "createdAt", updated_at AS "updatedAt"`;
const validDisplays = ['banner', 'ticker', 'popup'];
const validFrequencies = ['always', 'once_per_session', 'once_per_day'];

const getPublished = async (req: Request, res: Response) => {
  const path = String(req.query.path || '/');
  const canSeeStaffMessage = req.user?.role === 'Agent' || req.user?.role === 'SuperAdmin';
  const fields = canSeeStaffMessage
    ? selectFields.replace('title, message,', 'title, COALESCE(staff_message, message) AS message,')
    : selectFields;
  const result = await pool.query(`SELECT ${fields} FROM public.announcements
    WHERE is_active = TRUE AND starts_at <= now() AND (expires_at IS NULL OR expires_at > now())
      AND ('all' = ANY(pages) OR $1 = ANY(pages)) ORDER BY starts_at DESC`, [path]);
  res.setHeader('Cache-Control', 'private, no-store');
  res.json(result.rows);
};

router.get('/', getPublished);
router.get('/viewer', requireAuth, getPublished);

router.get('/buildbase-template', requireAuth, requireSuperAdmin, async (_req, res) => {
  const result = await pool.query('SELECT template FROM public.buildbase_announcement_template WHERE singleton');
  res.json(result.rows[0]?.template ?? defaultBuildbaseAnnouncementTemplate);
});

router.put('/buildbase-template', requireAuth, requireSuperAdmin, async (req, res) => {
  const { title, clientMessage, staffMessage, display, frequency, pages } = (req.body ?? {}) as Partial<BuildbaseAnnouncementTemplate>;
  if (typeof title !== 'string' || !title.trim() || title.length > 120 ||
      typeof clientMessage !== 'string' || !clientMessage.trim() || clientMessage.length > 1000 ||
      typeof staffMessage !== 'string' || !staffMessage.trim() || staffMessage.length > 1000) {
    return res.status(400).json({ error: 'Enter a title and both descriptions within the character limits.' });
  }
  if (!display || !Object.hasOwn(announcementDisplays, display) ||
      !frequency || !Object.hasOwn(announcementFrequencies, frequency) ||
      !Array.isArray(pages) || !pages.length ||
      !pages.every(page => announcementPages.some(option => option.value === page))) {
    return res.status(400).json({ error: 'Select a valid display, frequency, and at least one page.' });
  }
  const template: BuildbaseAnnouncementTemplate = {
    title: title.trim(),
    clientMessage: clientMessage.trim(),
    staffMessage: staffMessage.trim(),
    display,
    frequency,
    pages: pages.includes('all') ? ['all'] : [...new Set(pages)],
  };
  await pool.query(`INSERT INTO public.buildbase_announcement_template(singleton, template)
    VALUES(TRUE,$1::jsonb) ON CONFLICT(singleton) DO UPDATE SET template=EXCLUDED.template`, [JSON.stringify(template)]);
  res.json(template);
});

router.get('/admin', requireAuth, requireSuperAdmin, async (_req, res) => {
  const result = await pool.query(`SELECT ${selectFields} FROM public.announcements ORDER BY created_at DESC`);
  res.json(result.rows);
});

const validate = (body: any) => {
  if (!String(body.title || '').trim() || !String(body.message || '').trim()) return 'Title and message are required.';
  if (!validDisplays.includes(body.display)) return 'Select a valid display style.';
  if (!validFrequencies.includes(body.frequency)) return 'Select a valid frequency.';
  if (!body.startsAt || Number.isNaN(new Date(body.startsAt).getTime())) return 'Select a valid start date.';
  if (body.expiresAt && new Date(body.expiresAt) <= new Date(body.startsAt)) return 'Expiry must be after the start date.';
  if (!Array.isArray(body.pages) || !body.pages.length) return 'Select at least one page.';
};

router.post('/', requireAuth, requireSuperAdmin, async (req, res) => {
  const error = validate(req.body); if (error) return res.status(400).json({ error });
  const { title, message, display, frequency, startsAt, expiresAt, pages, isActive = true } = req.body;
  const result = await pool.query(`INSERT INTO public.announcements
    (title, message, display, frequency, starts_at, expires_at, pages, is_active, created_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ${selectFields}`,
    [title.trim(), message.trim(), display, frequency, startsAt, expiresAt || null, pages, isActive, req.user?.id]);
  res.status(201).json(result.rows[0]);
});

router.put('/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const error = validate(req.body); if (error) return res.status(400).json({ error });
  const { title, message, display, frequency, startsAt, expiresAt, pages, isActive } = req.body;
  const result = await pool.query(`UPDATE public.announcements SET title=$1, message=$2, display=$3,
    frequency=$4, starts_at=$5, expires_at=$6, pages=$7, is_active=$8, updated_at=now()
    WHERE announcement_id=$9 RETURNING ${selectFields}`,
    [title.trim(), message.trim(), display, frequency, startsAt, expiresAt || null, pages, Boolean(isActive), req.params.id]);
  if (!result.rows.length) return res.status(404).json({ error: 'Announcement not found.' });
  res.json(result.rows[0]);
});

router.delete('/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const result = await pool.query('DELETE FROM public.announcements WHERE announcement_id=$1 RETURNING announcement_id', [req.params.id]);
  if (!result.rows.length) return res.status(404).json({ error: 'Announcement not found.' });
  res.json({ ok: true });
});

export default router;

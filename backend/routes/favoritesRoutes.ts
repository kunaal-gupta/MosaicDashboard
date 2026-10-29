import { pool } from '../db.js';
import { recordClientActivity } from '../services/clientActivity.js';
import express from 'express';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { FavoriteRepo, FavoriteDashboardType } from '../repos/favoriteRepo.js';

const router = express.Router();

const isValidDashboardType = (value: unknown): value is FavoriteDashboardType =>
  value === 'INVENTORY' || value === 'ANALYTICS';

router.get('/', requireAuth, async (req, res) => {
  const rows = await FavoriteRepo.listByUser(req.user!.id);
  res.json(rows);
});

router.post('/', requireAuth, async (req, res) => {
  const { propertyId, dashboardType } = req.body ?? {};

  if (!propertyId || !isValidDashboardType(dashboardType)) {
    return res.status(400).json({ error: 'propertyId and valid dashboardType are required' });
  }

  await FavoriteRepo.add(req.user!.id, propertyId, dashboardType);
  await recordClientActivity(pool,req.user!.id,req.user!.sessionId,{kind:'FAVORITE_ADDED',propertyId,dashboardType}).catch(error=>console.error('Client favorite activity failed',error));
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

  const dashboardTypeRaw = req.query.dashboardType;

  const dashboardType =
    typeof dashboardTypeRaw === 'string'
      ? dashboardTypeRaw
      : Array.isArray(dashboardTypeRaw)
      ? dashboardTypeRaw[0]
      : undefined;

  if (!isValidDashboardType(dashboardType)) {
    return res.status(400).json({ error: 'Valid dashboardType query param is required' });
  }

  await FavoriteRepo.remove(req.user!.id, propertyId, dashboardType);
  await recordClientActivity(pool,req.user!.id,req.user!.sessionId,{kind:'FAVORITE_REMOVED',propertyId,dashboardType}).catch(error=>console.error('Client favorite activity failed',error));
  res.status(204).send();
});


router.get('/admin/overview', requireAuth, requireSuperAdmin, async (_req, res) => {
  const rows = await FavoriteRepo.listAllByUsers();
  const grouped = rows.reduce<Record<string, any>>((acc, row) => {
    if (!acc[row.userId]) {
      acc[row.userId] = {
        userId: row.userId,
        userName: row.userName,
        userEmail: row.userEmail,
        userRole: row.userRole,
        favorites: [],
      };
    }

    acc[row.userId].favorites.push({
      propertyId: row.propertyId,
      dashboardType: row.dashboardType,
      address: row.address,
      community: row.community,
      favoritedAt: row.favoritedAt,
    });

    return acc;
  }, {});

  res.json(Object.values(grouped));
});

export default router;

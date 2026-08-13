import { Router } from 'express';
import { upload } from '../middleware/upload.js';
import { UserService } from '../services/userService.js';
import { pool } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';


const router = Router();

const maskIpAddress = (ip?: string | null) => {
  if (!ip) return null;
  const normalized = ip.replace(/^::ffff:/, '');
  if (normalized.includes('.')) {
    const parts = normalized.split('.');
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.xxx.xxx` : 'Masked';
  }
  const parts = normalized.split(':').filter(Boolean);
  return `${parts.slice(0, 2).join(':') || 'IPv6'}:xxxx:xxxx`;
};

router.use(requireAuth, requireSuperAdmin);

/* ✅ GET USERS (MISSING) */
router.get('/', async (_req, res) => {
  const users = await UserService.list();
  res.json(users);
});

router.get('/:id/activity-summary', async (req, res) => {
  try {
    const rawId = req.params.id;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;
    const user = await UserService.getById(id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const [authResult, sessionResult, favoriteResult, noteResult, reportResult] = await Promise.all([
      pool.query(
        `
          SELECT
            event_id AS id, event_type AS type, occurred_at AS "happenedAt",
            session_id AS "sessionId", ip_address AS "ipAddress", user_agent AS "userAgent", metadata
          FROM public.auth_events WHERE user_id = $1
          ORDER BY occurred_at DESC LIMIT 100
        `,
        [id]
      ),
      pool.query(
        `SELECT session_id AS "sessionId", login_at AS "loginAt", last_seen_at AS "lastSeenAt",
                expires_at AS "expiresAt", logout_at AS "logoutAt", logout_reason AS "logoutReason",
                ip_address AS "ipAddress", user_agent AS "userAgent",
                CASE
                  WHEN logout_at IS NOT NULL OR revoked_at IS NOT NULL THEN 'LOGGED_OUT'
                  WHEN expires_at <= now() THEN 'EXPIRED'
                  WHEN last_seen_at >= now() - interval '5 minutes' THEN 'ACTIVE'
                  WHEN last_seen_at >= now() - interval '30 minutes' THEN 'IDLE'
                  ELSE 'INACTIVE'
                END AS status,
                EXTRACT(EPOCH FROM (COALESCE(logout_at, last_seen_at) - login_at))::bigint AS "durationSeconds"
         FROM public.auth_sessions WHERE user_id = $1 ORDER BY login_at DESC LIMIT 50`,
        [id]
      ),
      pool.query(
        `SELECT pn.id, pn.property_id AS "propertyId", pn.note,
                pn.created_at AS "createdAt", pn.updated_at AS "updatedAt",
                p.address, p.community
         FROM public.property_notes pn
         JOIN public.properties p ON p.property_id = pn.property_id
         WHERE pn.user_id = $1 ORDER BY pn.updated_at DESC LIMIT 100`,
        [id]
      ),
      pool.query(
        `
          SELECT
            f.created_at,
            f.dashboard_type,
            p.property_id,
            p.address,
            p.community,
            p.building_type,
            p.garage_type,
            p.beds,
            p.baths,
            t.list_price
          FROM public.user_favorites f
          JOIN public.properties p ON p.property_id = f.property_id
          LEFT JOIN LATERAL (
            SELECT tr.list_price
            FROM public.transactions tr
            WHERE tr.property_id = p.property_id
            ORDER BY tr.updated_on DESC
            LIMIT 1
          ) t ON true
          WHERE f.user_id = $1
          ORDER BY f.created_at DESC
          LIMIT 100
        `,
        [id]
      ),
      pool.query(
        `
          SELECT
            downloaded_at,
            report_type,
            file_name,
            community,
            property_count,
            property_ids,
            details
          FROM public.report_download_logs
          WHERE downloaded_by = $1
          ORDER BY downloaded_at DESC
          LIMIT 100
        `,
        [id]
      ),
    ]);

    const loginTimeline = authResult.rows.map((event) => ({
      ...event,
      ipAddress: maskIpAddress(event.ipAddress),
    }));
    const sessions = sessionResult.rows.map((session) => ({
      ...session,
      ipAddress: maskIpAddress(session.ipAddress),
      isActive: session.status === 'ACTIVE',
    }));

    const propertyActivity = favoriteResult.rows.map((row) => ({
      happenedAt: row.created_at,
      dashboardType: row.dashboard_type,
      propertyId: row.property_id,
      address: row.address,
      community: row.community,
      buildingType: row.building_type,
      garageType: row.garage_type,
      beds: row.beds,
      baths: row.baths,
      listPrice: row.list_price,
    }));

    const reportDownloads = reportResult.rows.map((row) => ({
      happenedAt: row.downloaded_at,
      reportType: row.report_type,
      fileName: row.file_name,
      community: row.community,
      propertyCount: row.property_count,
      propertyIds: row.property_ids ?? [],
      details: row.details ?? {},
    }));

    const communitiesViewed = Array.from(
      new Set(
        [...propertyActivity.map((item) => item.community), ...reportDownloads.map((item) => item.community)]
          .filter((value): value is string => Boolean(value))
      )
    ).slice(0, 12);

    return res.json({
      user,
      loginTimeline,
      presence: {
        isActive: sessions.some((session) => session.isActive),
        lastSeenAt: sessions[0]?.lastSeenAt ?? user.lastActive ?? null,
        activeSessionCount: sessions.filter((session) => session.isActive).length,
      },
      sessions,
      communitiesViewed,
      propertyActivity,
      propertyNotes: noteResult.rows,
      reportDownloads,
    });
  } catch (error: any) {
    console.error('FAILED TO FETCH USER ACTIVITY SUMMARY', error);
    return res.status(500).json({ message: error.message ?? 'Failed to fetch user activity summary' });
  }
});


/* CREATE USER */
router.post('/', upload.any(), async (req, res) => {
  try {
    const files = req.files as Express.Multer.File[] | undefined;
    const profilePhotoFile = files?.find((file) => file.fieldname === 'profilePhoto');
    const companyBannerFile = files?.find((file) => file.fieldname === 'companyBanner');
    const profilePhotoUrl = profilePhotoFile
      ? `/uploads/users/${profilePhotoFile.filename}`
      : null;
    const companyBannerUrl = companyBannerFile
      ? `/uploads/users/${companyBannerFile.filename}`
      : null;

    const user = await UserService.create({
      email: req.body.email,
      fullName: req.body.fullName || req.body.name,
      phone: req.body.phone || null,
      company: req.body.company || null,
      role: req.body.role,
      professionalRole: req.body.professionalRole || null,
      status: req.body.status || 'Active',
      title: req.body.title || null,
      location: req.body.location || null,
      licenseNumber: req.body.licenseNumber || 'N/A',
      licenseExpiry: req.body.licenseExpiry || null,
      notes: req.body.notes || null,
      profilePhoto: profilePhotoUrl,
      companyBanner: companyBannerUrl,
    });

    return res.status(201).json(user);

  } catch (err: any) {
    console.error('❌ CREATE USER ERROR');
    console.error('Message:', err.message);
    console.error('Body:', req.body);
    console.error('Files:', req.files);

    // 👇 return useful error to frontend
    return res.status(400).json({
      error: 'CREATE_USER_FAILED',
      message: err.message || 'Failed to create user',
    });
  }
});


/* UPDATE USER */
router.put('/:id', upload.any(), async (req, res) => {
  try {
    const files = req.files as Express.Multer.File[] | undefined;
    const profilePhotoFile = files?.find((file) => file.fieldname === 'profilePhoto');
    const companyBannerFile = files?.find((file) => file.fieldname === 'companyBanner');
    const profilePhotoUrl = profilePhotoFile
      ? `/uploads/users/${profilePhotoFile.filename}`
      : undefined;
    const companyBannerUrl = companyBannerFile
      ? `/uploads/users/${companyBannerFile.filename}`
      : undefined;

    const user = await UserService.update(String(req.params.id), {

      ...req.body,
      profilePhoto: profilePhotoUrl,
      companyBanner: companyBannerUrl,
    });

    res.json(user);
  } catch (err: any) {
  console.error('❌ UPDATE USER ERROR:', err);
  res.status(500).json({
    message: 'Internal server error',
    error: err.message,
    stack: err.stack
  });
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

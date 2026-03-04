import { Router } from 'express';
import { upload } from '../middleware/upload.js';
import { UserService } from '../services/userService.js';
import { pool } from '../db.js';


const router = Router();

/* ✅ GET USERS (MISSING) */
router.get('/', async (_req, res) => {
  const users = await UserService.list();
  res.json(users);
});

router.get('/:id/activity-summary', async (req, res) => {
  try {
    const { id } = req.params;
    const user = await UserService.getById(id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const [otpResult, favoriteResult, reportResult] = await Promise.all([
      pool.query(
        `
          SELECT
            id,
            created_at,
            expires_at,
            used
          FROM login_otps
          WHERE LOWER(email) = LOWER($1)
          ORDER BY created_at DESC
          LIMIT 40
        `,
        [user.email]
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

    const loginTimeline = otpResult.rows.map((row) => ({
      id: row.id,
      type: row.used ? 'LOGIN_VERIFIED' : 'LOGIN_REQUESTED',
      happenedAt: row.created_at,
      expiresAt: row.expires_at,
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
      communitiesViewed,
      propertyActivity,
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

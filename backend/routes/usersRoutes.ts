import { Router } from 'express';
import { upload } from '../middleware/upload.js';
import { UserService } from '../services/userService.js';


const router = Router();

/* ✅ GET USERS (MISSING) */
router.get('/', async (_req, res) => {
  const users = await UserService.list();
  res.json(users);
});


/* CREATE USER */
router.post('/', upload.fields([
  { name: 'profilePhoto', maxCount: 1 },
  { name: 'companyBanner', maxCount: 1 }
]), async (req, res) => {
  try {
    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    const profilePhotoFile = files?.profilePhoto?.[0];
    const companyBannerFile = files?.companyBanner?.[0];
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
router.put('/:id', upload.fields([
  { name: 'profilePhoto', maxCount: 1 },
  { name: 'companyBanner', maxCount: 1 }
]), async (req, res) => {
  try {
    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    const profilePhotoFile = files?.profilePhoto?.[0];
    const companyBannerFile = files?.companyBanner?.[0];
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
  } catch {
    res.status(500).json({ message: 'Internal server error' });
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

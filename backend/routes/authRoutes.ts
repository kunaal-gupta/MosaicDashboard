import { adminNotifications } from '../services/adminNotifications.js';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { hashOTP, generateOTP } from '../util/otp.js';
import { sendAccessRequestReceivedEmail, sendOTPEmail } from '../services/emailService.js';
import { UserRepo } from '../repos/userRepo.js';
import { upload } from '../middleware/upload.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const getClientAccessScope = async (userId: string) => {
  const { rows } = await pool.query(
    `
    SELECT
      aca.permissions,
      aca.agent_id,
      u.full_name AS agent_name,
      u.email AS agent_email
    FROM public.agent_client_access aca
    JOIN public.users u ON u.userid = aca.agent_id
    WHERE aca.client_id = $1
      AND aca.status = 'ACTIVE'
    ORDER BY aca.updated_at DESC
    LIMIT 1
    `,
    [userId]
  );

  if (!rows.length) {
    return null;
  }

  return {
    permissions: rows[0].permissions,
    agentId: rows[0].agent_id,
    agentName: rows[0].agent_name,
    agentEmail: rows[0].agent_email,
  };
};


const validProfessionalRoles = new Set(['Agent', 'Buyer Client', 'Property Builder']);
const validAccessRoles = new Set(['Agent', 'Builder/Client']);

/* REGISTER ACCESS REQUEST */
router.post('/register', upload.single('profilePhoto'), async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const fullName = String(req.body?.fullName ?? '').trim();
  const phoneNumber = String(req.body?.phoneNumber ?? '').trim();
  const company = String(req.body?.company ?? '').trim();
  const professionalRole = String(req.body?.professionalRole ?? '').trim();
  const accessRole = String(req.body?.accessRole ?? '').trim();
  const location = String(req.body?.location ?? '').trim();
  const profilePhoto = req.file ? `/uploads/users/${req.file.filename}` : null;

  if (!email || !fullName || !phoneNumber || !company || !professionalRole || !accessRole) {
    return res.status(400).json({ error: 'Required profile fields are missing' });
  }

  if (!validProfessionalRoles.has(professionalRole) || !validAccessRoles.has(accessRole)) {
    return res.status(400).json({ error: 'Invalid role selected' });
  }

  try {
    const existingUser = await pool.query('SELECT 1 FROM public.users WHERE LOWER(email) = LOWER($1) LIMIT 1', [email]);
    if ((existingUser.rowCount ?? 0) > 0) {
      return res.status(409).json({ error: 'A user with this email already exists' });
    }

    const { rows } = await pool.query(
      `
      INSERT INTO public.access_requests (
        email, full_name, phone_number, company, professional_role, location, profile_photo, access_role, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Pending')
      ON CONFLICT (email) DO UPDATE
      SET full_name = EXCLUDED.full_name,
          phone_number = EXCLUDED.phone_number,
          company = EXCLUDED.company,
          professional_role = EXCLUDED.professional_role,
          location = EXCLUDED.location,
          profile_photo = COALESCE(EXCLUDED.profile_photo, public.access_requests.profile_photo),
          access_role = EXCLUDED.access_role,
          status = 'Pending',
          reviewed_by = NULL,
          reviewed_at = NULL,
          rejection_reason = NULL,
          updated_at = now()
      WHERE public.access_requests.status IN ('Pending', 'Rejected')
      RETURNING request_id, email, full_name AS "fullName", status;
      `,
      [email, fullName, phoneNumber, company, professionalRole, location || null, profilePhoto, accessRole]
    );

    if (!rows.length) {
      return res.status(409).json({ error: 'This access request is already being processed' });
    }

    await adminNotifications.enqueue('access_request', `access:${rows[0].request_id || rows[0].requestId}:${Date.now()}`, 'Radar: new access request', `New access request from ${fullName}
Email: ${email}
Review it in Admin → Users & Roles.`).catch(() => console.error('Unable to queue access request admin notification'));
    await sendAccessRequestReceivedEmail({ to: email, fullName }).catch((error) => {
      console.error('Failed to send access request confirmation email', error);
    });

    return res.status(201).json({ success: true, request: rows[0] });
  } catch (error: any) {
    console.error('REGISTER ACCESS REQUEST ERROR', error);
    return res.status(400).json({ error: error.message ?? 'Unable to submit access request' });
  }
});

/* REQUEST OTP */
router.post('/request-otp', async (req, res) => {
  const { email } = req.body;
  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ message: 'Email required' });
  }

  const normalizedEmail = email.trim().toLowerCase();

  // ✅ Check ACTIVE user exists
  const userRes = await pool.query(
    `
    SELECT 1
    FROM users
    WHERE LOWER(email) = LOWER($1)
      AND LOWER(TRIM(status)) = 'active'
    `,
    [normalizedEmail]
  );

  // ⛔ Prevent enumeration
  if (!userRes.rowCount) {
    return res.json({ success: true });
  }

  // Remove codes that can no longer be used, but keep recently requested codes
  // valid. Email providers can deliver messages out of order; invalidating the
  // previous code here makes a delayed email useless as soon as a user resends.
  await pool.query(
    `
    DELETE FROM login_otps
    WHERE email = $1 AND (used = true OR expires_at <= now())
    `,
    [normalizedEmail]
  );

  // ✅ Generate new OTP
  const otp = generateOTP();
  const otpHash = hashOTP(otp);
  await pool.query(
    `
    INSERT INTO login_otps (email, otp_hash, expires_at)
    VALUES ($1, $2, now() + INTERVAL '10 minutes')
    `,
    [normalizedEmail, otpHash]
  );

  // Bound the number of simultaneously valid codes while still tolerating
  // delayed or out-of-order delivery.
  await pool.query(
    `
    UPDATE login_otps
    SET used = true
    WHERE id IN (
      SELECT id
      FROM login_otps
      WHERE email = $1 AND used = false
      ORDER BY created_at DESC
      OFFSET 3
    )
    `,
    [normalizedEmail]
  );

  await sendOTPEmail(normalizedEmail, otp);


  return res.json({ success: true });
});

/* VERIFY OTP */
router.post('/verify-otp', async (req, res) => {
  const { email, otp } = req.body;
  const normalizedOtp = typeof otp === 'string' ? otp.replace(/\D/g, '') : '';
  if (typeof email !== 'string' || !/^\d{6}$/.test(normalizedOtp)) {
    return res.status(400).json({ message: 'Email and a 6-digit code are required' });
  }
  const normalizedEmail = email.trim().toLowerCase();

  const otpHash = hashOTP(normalizedOtp);

  // Match and consume the code atomically. This prevents two concurrent
  // verification requests from successfully reusing the same one-time code.
  const { rows } = await pool.query(
    `
    UPDATE login_otps
    SET used = true
    WHERE id = (
      SELECT id
      FROM login_otps
      WHERE email = $1
        AND otp_hash = $2
        AND used = false
        AND expires_at > now()
      ORDER BY created_at DESC
      LIMIT 1
    )
      AND used = false
    RETURNING id
    `,
    [normalizedEmail, otpHash]
  );

  if (!rows.length) {
    const diagnostic = await pool.query(
      `
      SELECT
        COUNT(*) > 0 AS "codeExists",
        COUNT(*) FILTER (WHERE used = false) > 0 AS "hasUnusedCode",
        COUNT(*) FILTER (WHERE used = false AND expires_at > now()) > 0 AS "hasUnexpiredCode"
      FROM login_otps
      WHERE email = $1 AND otp_hash = $2
      `,
      [normalizedEmail, otpHash]
    );
    const state = diagnostic.rows[0] ?? {};
    const failureCode = !state.codeExists
      ? 'OTP_INVALID'
      : !state.hasUnusedCode
        ? 'OTP_ALREADY_USED'
        : 'OTP_EXPIRED';
    const message = failureCode === 'OTP_ALREADY_USED'
      ? 'This verification code has already been used. Request a new code.'
      : failureCode === 'OTP_EXPIRED'
        ? 'This verification code has expired. Request a new code.'
        : 'The verification code does not match. Use a code from one of the three most recent emails.';

    console.warn('OTP verification rejected', { email: normalizedEmail, failureCode });
    return res.status(401).json({ message, code: failureCode });
  }

  // A successful sign-in also consumes every other outstanding code for this address.
  await pool.query(
    `UPDATE login_otps SET used = true WHERE email = $1 AND used = false`,
    [normalizedEmail]
  );

  const userRes = await pool.query(
    `SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [normalizedEmail]
  );

  const user = userRes.rows[0];

  const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000);
  const ipAddress = req.ip || req.socket.remoteAddress || null;
  const userAgent = req.get('user-agent') || null;
  const sessionResult = await pool.query(
    `INSERT INTO public.auth_sessions (user_id, expires_at, ip_address, user_agent)
     VALUES ($1, $2, $3, $4) RETURNING session_id`,
    [user.userid, expiresAt, ipAddress, userAgent]
  );
  const sessionId = sessionResult.rows[0].session_id;
  await pool.query(
    `INSERT INTO public.auth_events (user_id, session_id, event_type, ip_address, user_agent)
     VALUES ($1, $2, 'LOGIN_SUCCESS', $3, $4)`,
    [user.userid, sessionId, ipAddress, userAgent]
  );
  await pool.query('UPDATE public.users SET last_active = now() WHERE userid = $1', [user.userid]);

  const token = jwt.sign(
    { userid: user.userid, role: user.access_role, sessionId },
    process.env.JWT_SECRET!,
    { expiresIn: '12h' }
  );


  return res.json({
    token,
    user: {
      id: user.userid,
      name: user.full_name,
      email: user.email,
      role: user.access_role,
      phoneNumber: user.phone_number,
      jobTitle: user.job_title,
      location: user.location,
      company: user.company,
      licenseNumber: user.license_number,
      profilePhoto: user.profile_photo,
      companyBanner: user.company_banner,
      accessScope: user.access_role === 'Builder/Client' ? await getClientAccessScope(user.userid) : null,
    },
  });
});

router.post('/heartbeat', requireAuth, (_req, res) => res.status(204).send());

router.post('/logout', requireAuth, async (req, res) => {
  const ipAddress = req.ip || req.socket.remoteAddress || null;
  const userAgent = req.get('user-agent') || null;
  const result = await pool.query(
    `UPDATE public.auth_sessions
     SET logout_at = COALESCE(logout_at, now()), logout_reason = COALESCE(logout_reason, 'USER_LOGOUT')
     WHERE session_id = $1 AND user_id = $2 AND logout_at IS NULL
     RETURNING logout_at`,
    [req.user!.sessionId, req.user!.id]
  );
  if (result.rows.length) {
    await pool.query(
      `INSERT INTO public.auth_events (user_id, session_id, event_type, ip_address, user_agent, metadata)
       VALUES ($1, $2, 'LOGOUT', $3, $4, $5::jsonb)`,
      [req.user!.id, req.user!.sessionId, ipAddress, userAgent, JSON.stringify({ reason: 'USER_LOGOUT' })]
    );
  }
  return res.status(204).send();
});

/* KEEP THIS */
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await UserRepo.getUserById(req.user!.id);
    if (!user) return res.status(401).json(null);

    const accessScope = user.access_role === 'Builder/Client'
      ? await getClientAccessScope(user.userid)
      : null;

    res.json({
      id: user.userid,
      name: user.full_name,
      email: user.email,
      role: user.access_role,
      status: user.status,
      phoneNumber: user.phone_number,
      jobTitle: user.job_title,
      professionalRole: user.professional_role,

      location: user.location,
      company: user.company,
      licenseNumber: user.license_number,
      profilePhoto: user.profile_photo,
      companyBanner: user.company_banner,
      accessScope,
    });
  } catch {
    res.status(401).json(null);
  }
});

export default router;

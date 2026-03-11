import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { hashOTP, generateOTP } from '../util/otp.js';
import { sendOTPEmail } from '../services/emailService.js';
import { verifyToken } from '../util/jwt.js';
import { UserRepo } from '../repos/userRepo.js';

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

/* REQUEST OTP */
router.post('/request-otp', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email required' });
  }

  const normalizedEmail = email.toLowerCase();

  // ✅ Check ACTIVE user exists
  const userRes = await pool.query(
    `
    SELECT 1
    FROM users
    WHERE LOWER(email) = LOWER($1)
      AND status = 'Active'
    `,
    [normalizedEmail]
  );

  // ⛔ Prevent enumeration
  if (!userRes.rowCount) {
    return res.json({ success: true });
  }

  // ✅ Invalidate previous OTPs FIRST
  await pool.query(
    `
    UPDATE login_otps
    SET used = true
    WHERE email = $1 AND used = false
    `,
    [normalizedEmail]
  );

  // ✅ Generate new OTP
  const otp = generateOTP();
  const otpHash = hashOTP(otp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await pool.query(
    `
    INSERT INTO login_otps (email, otp_hash, expires_at)
    VALUES ($1, $2, $3)
    `,
    [normalizedEmail, otpHash, expiresAt]
  );

  await sendOTPEmail(email, otp);


  return res.json({ success: true });
});

/* VERIFY OTP */
router.post('/verify-otp', async (req, res) => {
  const { email, otp } = req.body;
  const normalizedEmail = email.toLowerCase();

  const otpHash = hashOTP(otp);

  const { rows } = await pool.query(
    `
    SELECT *
    FROM login_otps
    WHERE email = $1
      AND otp_hash = $2
      AND used = false
      AND expires_at > now()
    ORDER BY created_at DESC
    LIMIT 1
    `,
    [normalizedEmail, otpHash]
  );

  if (!rows.length) {
    return res.status(401).json({ message: 'Invalid or expired OTP' });
  }

  // ✅ Mark ONLY this OTP as used
  await pool.query(
    `UPDATE login_otps SET used = true WHERE id = $1`,
    [rows[0].id]
  );

  const userRes = await pool.query(
    `SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [normalizedEmail]
  );

  const user = userRes.rows[0];

  const token = jwt.sign(
    { userid: user.userid, role: user.access_role },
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
      location: user.location,
      company: user.company,
      licenseNumber: user.license_number,
      profilePhoto: user.profile_photo,
      companyBanner: user.company_banner,
      accessScope: user.access_role === 'Builder/Client' ? await getClientAccessScope(user.userid) : null,
    },
  });
});

/* KEEP THIS */
router.get('/me', async (req, res) => {
  try {
    const auth = req.headers.authorization;
    if (!auth) return res.status(401).json(null);

    const token = auth.split(' ')[1];
    const decoded = verifyToken(token) as { userid: string };

    const user = await UserRepo.getUserById(decoded.userid);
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

import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { hashOTP, generateOTP } from '../util/otp.js';
import { sendOTPEmail } from '../services/emailService.js';
import { verifyToken } from '../util/jwt.js';
import { UserRepo } from '../repos/userRepo.js';

const router = express.Router();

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
console.log('reqest OTP ENV', {
  NODE_ENV: process.env.NODE_ENV,
  DB_HOST: process.env.DB_HOST,
  DB_NAME: process.env.DB_NAME
});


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

  console.log('VERIFY OTP ENV', {
  NODE_ENV: process.env.NODE_ENV,
  DB_HOST: process.env.DB_HOST,
  DB_NAME: process.env.DB_NAME
});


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

    res.json({
      id: user.userid,
      name: user.full_name,
      email: user.email,
      role: user.access_role,
      location: user.location,
      company: user.company,
      licenseNumber: user.license_number,
      profilePhoto: user.profile_photo,
    });
  } catch {
    res.status(401).json(null);
  }
});

export default router;

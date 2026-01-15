import { pool } from '../db.js';

export async function cleanupExpiredOtps() {
  try {
    const result = await pool.query(`
      DELETE FROM login_otps
      WHERE expires_at < now()
    `);

    if (result.rowCount && result.rowCount > 0) {
      console.log(`🧹 OTP cleanup: removed ${result.rowCount} expired OTPs`);
    }
  } catch (err) {
    console.error('❌ OTP cleanup failed:', err);
  }
}

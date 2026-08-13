import { pool } from '../db.js';

export const cleanupAuthenticationHistory = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const sessions = await client.query(`
      DELETE FROM public.auth_sessions
      WHERE (logout_at IS NOT NULL OR revoked_at IS NOT NULL OR expires_at <= now())
        AND GREATEST(login_at, last_seen_at, COALESCE(logout_at, login_at), COALESCE(revoked_at, login_at), expires_at)
          < now() - interval '90 days'
    `);
    const events = await client.query(`
      DELETE FROM public.auth_events
      WHERE occurred_at < now() - CASE
        WHEN event_category = 'SECURITY' THEN interval '24 months'
        ELSE interval '12 months'
      END
    `);
    await client.query('COMMIT');
    console.log(`Authentication retention cleanup removed ${sessions.rowCount ?? 0} sessions and ${events.rowCount ?? 0} events`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

import { pool } from '../db.js';

export const HotlistRepo = {
  async getOrCreateShareLink(userId: string) {
    const { rows } = await pool.query(
      `INSERT INTO public.user_hotlist_share_links (user_id)
       VALUES ($1)
       ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
       RETURNING share_token AS "shareToken"`,
      [userId]
    );
    return rows[0];
  },

  async replaceShareLink(userId: string) {
    const { rows } = await pool.query(
      `INSERT INTO public.user_hotlist_share_links (user_id, share_token)
       VALUES ($1, gen_random_uuid())
       ON CONFLICT (user_id) DO UPDATE
       SET share_token = gen_random_uuid(), updated_at = now()
       RETURNING share_token AS "shareToken"`,
      [userId]
    );
    return rows[0];
  },

  async getSharedHotlist(shareToken: string) {
    const { rows: owners } = await pool.query(
      `SELECT u.userid AS "userId", u.full_name AS name, u.email, u.phone_number AS phone,
              u.company, u.job_title AS title, u.location, u.license_number AS "licenseNumber",
              u.profile_photo AS "imageUrl", u.company_banner AS "companyBanner"
       FROM public.user_hotlist_share_links s
       JOIN public.users u ON u.userid = s.user_id
       WHERE s.share_token = $1`,
      [shareToken]
    );
    if (!owners.length) return null;
    const properties = await this.listByUser(owners[0].userId);
    return { owner: owners[0], properties };
  },

  async shareTokenBelongsToUser(userId: string, shareToken: string) {
    const { rowCount } = await pool.query(
      `SELECT 1 FROM public.user_hotlist_share_links
       WHERE user_id = $1 AND share_token = $2`,
      [userId, shareToken]
    );
    return Boolean(rowCount);
  },

  async add(userId: string, propertyId: string) {
    await pool.query(
      `
      INSERT INTO public.user_hotlist_properties (user_id, property_id)
      VALUES ($1, $2)
      ON CONFLICT (user_id, property_id)
      DO UPDATE SET created_at = now();
      `,
      [userId, propertyId]
    );
  },

  async remove(userId: string, propertyId: string) {
    await pool.query(
      `
      DELETE FROM public.user_hotlist_properties
      WHERE user_id = $1 AND property_id = $2;
      `,
      [userId, propertyId]
    );
  },

  async listByUser(userId: string) {
    const { rows } = await pool.query(
      `
      SELECT
        h.property_id AS "propertyId",
        h.created_at AS "savedAt"
      FROM public.user_hotlist_properties h
      JOIN public.properties p ON p.property_id = h.property_id
      WHERE h.user_id = $1
        AND p.is_hidden IS NOT TRUE
      ORDER BY h.created_at DESC;
      `,
      [userId]
    );

    return rows;
  },
};

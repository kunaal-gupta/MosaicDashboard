import { pool } from '../db.js';

export const HotlistRepo = {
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
      ORDER BY h.created_at DESC;
      `,
      [userId]
    );

    return rows;
  },
};

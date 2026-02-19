import { pool } from '../db.js';

export type FavoriteDashboardType = 'INVENTORY' | 'ANALYTICS';

export const FavoriteRepo = {
  async add(userId: string, propertyId: string, dashboardType: FavoriteDashboardType) {
    await pool.query(
      `
      DELETE FROM public.user_favorites
      WHERE user_id = $1 AND property_id = $2;

      INSERT INTO public.user_favorites (user_id, property_id, dashboard_type)
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id, property_id, dashboard_type)
      DO UPDATE SET dashboard_type = EXCLUDED.dashboard_type, created_at = now();
      `,
      [userId, propertyId, dashboardType]
    );
  },

  async remove(userId: string, propertyId: string, dashboardType: FavoriteDashboardType) {
    await pool.query(
      `
      DELETE FROM public.user_favorites
      WHERE user_id = $1 AND property_id = $2 AND dashboard_type = $3;
      `,
      [userId, propertyId, dashboardType]
    );
  },

  async listByUser(userId: string) {
    const { rows } = await pool.query(
      `
      SELECT
        f.dashboard_type AS "dashboardType",
        f.property_id AS "propertyId",
        f.created_at AS "favoritedAt",
        p.community,
        p.address,
        p.property_style AS "propertyStyle",
        p.building_type AS "buildingType",
        p.beds,
        p.baths,
        p.size,
        t.status,
        t.list_price AS "listPrice",
        t.sold_price AS "soldPrice"
      FROM public.user_favorites f
      JOIN public.properties p ON p.property_id = f.property_id
      LEFT JOIN LATERAL (
        SELECT status, list_price, sold_price
        FROM public.transactions tx
        WHERE tx.property_id = f.property_id
        ORDER BY tx.updated_on DESC
        LIMIT 1
      ) t ON TRUE
      WHERE f.user_id = $1
      ORDER BY f.created_at DESC;
      `,
      [userId]
    );

    return rows;
  },

  async listAllByUsers() {
    const { rows } = await pool.query(
      `
      SELECT
        u.userid AS "userId",
        u.full_name AS "userName",
        u.email AS "userEmail",
        u.access_role AS "userRole",
        f.dashboard_type AS "dashboardType",
        f.property_id AS "propertyId",
        f.created_at AS "favoritedAt",
        p.community,
        p.address
      FROM public.user_favorites f
      JOIN public.users u ON u.userid = f.user_id
      JOIN public.properties p ON p.property_id = f.property_id
      ORDER BY u.full_name ASC, f.created_at DESC;
      `
    );

    return rows;
  },
};

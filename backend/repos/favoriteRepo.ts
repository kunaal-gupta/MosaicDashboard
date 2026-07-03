import { pool } from '../db.js';

export type FavoriteDashboardType = 'INVENTORY' | 'ANALYTICS';

export const FavoriteRepo = {
  async add(userId: string, propertyId: string, dashboardType: FavoriteDashboardType) {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      await client.query(
        `
        DELETE FROM public.user_favorites
        WHERE user_id = $1 AND property_id = $2;
        `,
        [userId, propertyId]
      );

      await client.query(
        `
        INSERT INTO public.user_favorites (user_id, property_id, dashboard_type)
        VALUES ($1, $2, $3)
        ON CONFLICT (user_id, property_id, dashboard_type)
        DO UPDATE SET created_at = now();
        `,
        [userId, propertyId, dashboardType]
      );

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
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
        t.previous_list_price AS "previousListPrice",
        t.sold_price AS "soldPrice"
      FROM public.user_favorites f
      JOIN public.properties p ON p.property_id = f.property_id
      LEFT JOIN LATERAL (
        SELECT
          status,
          list_price,
          sold_price,
          LAG(list_price) OVER (
            PARTITION BY property_id
            ORDER BY updated_on
          ) AS previous_list_price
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

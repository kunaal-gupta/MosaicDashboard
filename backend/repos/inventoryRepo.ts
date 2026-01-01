import { pool } from '../db.js';

export const fetchActiveInventory = async () => {
  const { rows } = await pool.query(`
    SELECT
      p.property_id,
      p.community,
      p.address,
      p.property_builder AS builder,
      p.beds,
      p.baths,
      p.size AS sqft,
      p.building_type AS type,
      p.separate_entrance,
      p.landscaped,
      p.possession,
      t.status,
      t.list_price
    FROM properties p
    JOIN LATERAL (
      SELECT *
      FROM transactions
      WHERE property_id = p.property_id
      ORDER BY updated_on DESC
      LIMIT 1
    ) t ON true
  `);

  return rows;
};

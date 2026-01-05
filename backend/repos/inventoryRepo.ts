import { pool } from '../db.js';

export const fetchActiveInventory = async () => {
  const { rows } = await pool.query(`
    SELECT
      p.property_id as id,
      p.property_builder as propertyBuilder,
      p.community,
      p.address,
      p.beds,
      p.baths,
      p.size,
      p.building_type as buildingType,
      p.floors,
      p.basement,
      p.separate_entrance as separateEntrance,
      p.landscaped,
      p.possession,
      p.garage_type as garageType,
      p.den_level as denLevel,
      t.status,
      t.list_price as listPrice,
      t.sold_price as soldPrice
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

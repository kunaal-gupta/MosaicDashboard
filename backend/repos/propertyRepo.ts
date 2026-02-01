import { pool } from '../db.js';

export type DBProperty = {
  property_id: string;
  community: string;
  address: string;
  property_builder: string | null;
  building_type: string | null;
  property_style: string | null;
  beds: number | null;
  baths: number | null;
  size: number | null;
};

export const PropertyRepo = {
  async getAllWithLastTransaction() {
    const { rows } = await pool.query(`
      SELECT
        p.property_id AS "id",
        p.community AS "community",
        p.address AS "address",
        p.property_builder AS "propertyBuilder",
        p.building_type AS "buildingType",
        p.property_style AS "propertyStyle",
        p.beds AS "beds",
        p.baths AS "baths",
        p.size AS "size",
        t.transaction_id AS "lastTransactionId",
        t.status AS "lastTransactionStatus",
        t.updated_on AS "lastTransactionUpdate",
        t.list_price AS "listPrice",
        t.sold_price AS "soldPrice",
        t.sold_date AS "soldDate"
      FROM properties p
      LEFT JOIN LATERAL (
        SELECT transaction_id, status, list_price, sold_price, sold_date, updated_on
        FROM transactions
        WHERE property_id = p.property_id
        ORDER BY updated_on DESC
        LIMIT 1
      ) t ON true
      ORDER BY p.added_date DESC NULLS LAST, p.property_id ASC;
    `);

    return rows;
  },

  async getById(id: string) {
    const { rows } = await pool.query(
      `
        SELECT
          property_id,
          community,
          address,
          property_builder,
          building_type,
          property_style,
          beds,
          baths,
          size
        FROM properties
        WHERE property_id = $1;
      `,
      [id]
    );
    return rows[0] ?? null;
  },

  async getWithLastTransaction(id: string) {
    const { rows } = await pool.query(
      `
      SELECT
        p.property_id AS "id",
        p.community AS "community",
        p.address AS "address",
        p.property_builder AS "propertyBuilder",
        p.building_type AS "buildingType",
        p.property_style AS "propertyStyle",
        p.beds AS "beds",
        p.baths AS "baths",
        p.size AS "size",
        t.transaction_id AS "lastTransactionId",
        t.status AS "lastTransactionStatus",
        t.updated_on AS "lastTransactionUpdate",
        t.list_price AS "listPrice",
        t.sold_price AS "soldPrice",
        t.sold_date AS "soldDate"
      FROM properties p
      LEFT JOIN LATERAL (
        SELECT transaction_id, status, list_price, sold_price, sold_date, updated_on
        FROM transactions
        WHERE property_id = p.property_id
        ORDER BY updated_on DESC
        LIMIT 1
      ) t ON true
      WHERE p.property_id = $1;
      `,
      [id]
    );
    return rows[0] ?? null;
  },

  async create(payload: DBProperty) {
    const { rows } = await pool.query(
      `
      INSERT INTO properties (
        property_id,
        community,
        address,
        property_builder,
        building_type,
        property_style,
        beds,
        baths,
        size
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING *;
      `,
      [
        payload.property_id,
        payload.community,
        payload.address,
        payload.property_builder,
        payload.building_type,
        payload.property_style,
        payload.beds,
        payload.baths,
        payload.size
      ]
    );
    return rows[0];
  },

  async update(payload: DBProperty) {
    const { rows } = await pool.query(
      `
      UPDATE properties
      SET
        community = $2,
        address = $3,
        property_builder = $4,
        building_type = $5,
        property_style = $6,
        beds = $7,
        baths = $8,
        size = $9
      WHERE property_id = $1
      RETURNING *;
      `,
      [
        payload.property_id,
        payload.community,
        payload.address,
        payload.property_builder,
        payload.building_type,
        payload.property_style,
        payload.beds,
        payload.baths,
        payload.size
      ]
    );
    return rows[0];
  },

  async delete(id: string) {
    await pool.query(`DELETE FROM properties WHERE property_id = $1;`, [id]);
  }
};

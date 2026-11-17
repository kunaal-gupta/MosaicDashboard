import { pool } from '../db.js';

const toNullableTimestamp = (v?: unknown): string | null => {
  if (v === null || v === undefined) return null;

  // Already a Date object
  if (v instanceof Date) {
    return isNaN(v.getTime()) ? null : v.toISOString();
  }

  // String input
  if (typeof v === 'string') {
    const trimmed = v.trim();
    return trimmed === '' ? null : trimmed;
  }

  // Anything else (number, object, etc.)
  return null;
};




export type DBTransaction = {
  transaction_id: string;
  property_id: string;
  status: string;
  dom: number | null;
  mls_number: string | null;
  mls_source: string | null;
  list_price: number | null;
  sold_price: number | null;
  sold_date: string | null;
  construction_stage?: number | null;
};


export const TransactionRepo = {
  async getAll() {
    const { rows } = await pool.query(`
      SELECT
        t.transaction_id AS "id",
        t.property_id AS "propertyId",
        t.status AS "status",
        t.construction_stage AS "constructionStage",
        t.construction_stage_updated_at AS "constructionStageUpdatedAt",
        t.dom AS "dom",
        t.mls_number AS "mlsNumber",
        t.mls_source AS "mlsSource",
        t.list_price AS "listPrice",
        t.sold_price AS "soldPrice",
        t.sold_date AS "soldDate",
        t.updated_on AS "updatedOn"
      FROM transactions t
      JOIN properties p ON p.property_id = t.property_id
      WHERE p.is_hidden IS NOT TRUE
      ORDER BY t.updated_on DESC;
    `);
    return rows;
  },

  async getById(id: string) {
    const { rows } = await pool.query(
      `
      SELECT
        transaction_id,
        property_id,
        status,
        construction_stage,
        construction_stage_updated_at,
        dom,
        mls_number,
        mls_source,
        list_price,
        sold_price,
        sold_date,
        updated_on
      FROM transactions
      WHERE transaction_id = $1;
      `,
      [id]
    );
    return rows[0] ?? null;
  },

  async getLatestByPropertyId(propertyId: string) {
    const { rows } = await pool.query(
      `
      SELECT
        transaction_id,
        property_id,
        status,
        construction_stage,
        construction_stage_updated_at,
        dom,
        mls_number,
        mls_source,
        list_price,
        sold_price,
        sold_date,
        updated_on
      FROM transactions
      WHERE property_id = $1
      ORDER BY updated_on DESC
      LIMIT 1;
      `,
      [propertyId]
    );
    return rows[0] ?? null;
  },

  async exists(id: string) {
    const { rows } = await pool.query(
      `SELECT 1 FROM transactions WHERE transaction_id = $1;`,
      [id]
    );
    return rows.length > 0;
  },

  async create(payload: DBTransaction) {
    const cleanSoldDate = toNullableTimestamp(payload.sold_date);

    const { rows } = await pool.query(
      `
      INSERT INTO transactions (
        transaction_id,
        property_id,
        status,
        dom,
        mls_number,
        mls_source,
        list_price,
        sold_price,
        sold_date,
        construction_stage
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING
        transaction_id AS "id",
        property_id AS "propertyId",
        status AS "status",
        construction_stage AS "constructionStage",
        construction_stage_updated_at AS "constructionStageUpdatedAt",
        dom AS "dom",
        mls_number AS "mlsNumber",
        mls_source AS "mlsSource",
        list_price AS "listPrice",
        sold_price AS "soldPrice",
        sold_date AS "soldDate",
        updated_on AS "updatedOn";
      `,
      [
        payload.transaction_id,
        payload.property_id,
        payload.status,
        payload.dom,
        payload.mls_number,
        payload.mls_source,
        payload.list_price,
        payload.sold_price,
        cleanSoldDate,
        payload.construction_stage ?? null
      ]
    );
    return rows[0];
  },

  async update(id: string, payload: Omit<DBTransaction, 'transaction_id'>) {
    const cleanSoldDate = toNullableTimestamp(payload.sold_date);

    const { rows } = await pool.query(
      `
      UPDATE transactions SET
        property_id = $2,
        status = $3,
        dom = $4,
        mls_number = $5,
        mls_source = $6,
        list_price = $7,
        sold_price = $8,
        sold_date = $9,
        construction_stage = $10,
        updated_on = NOW()
      WHERE transaction_id = $1
      RETURNING
        transaction_id AS "id",
        property_id AS "propertyId",
        status AS "status",
        construction_stage AS "constructionStage",
        construction_stage_updated_at AS "constructionStageUpdatedAt",
        dom AS "dom",
        mls_number AS "mlsNumber",
        mls_source AS "mlsSource",
        list_price AS "listPrice",
        sold_price AS "soldPrice",
        sold_date AS "soldDate",
        updated_on AS "updatedOn";
      `,
      [
        id,
        payload.property_id,
        payload.status,
        payload.dom,
        payload.mls_number,
        payload.mls_source,
        payload.list_price,
        payload.sold_price,
        cleanSoldDate,
        payload.construction_stage ?? null
      ]
    );

    return rows[0] ?? null;
  },

  async delete(id: string) {
    await pool.query(`DELETE FROM transactions WHERE transaction_id = $1;`, [id]);
  }
};

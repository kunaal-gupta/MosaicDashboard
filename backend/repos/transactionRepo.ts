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




const prunePropertyTransactions = async (propertyId: string) => {
  await pool.query(
    `
      DELETE FROM transactions
      WHERE transaction_id IN (
        SELECT transaction_id
        FROM (
          SELECT
            transaction_id,
            ROW_NUMBER() OVER (PARTITION BY property_id ORDER BY updated_on DESC, transaction_id DESC) AS row_number
          FROM transactions
          WHERE property_id = $1
        ) ranked_transactions
        WHERE row_number > 5
      );
    `,
    [propertyId]
  );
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
};


export const TransactionRepo = {
  async getAll() {
    const { rows } = await pool.query(`
      SELECT
        transaction_id AS "id",
        property_id AS "propertyId",
        status AS "status",
        dom AS "dom",
        mls_number AS "mlsNumber",
        mls_source AS "mlsSource",
        list_price AS "listPrice",
        sold_price AS "soldPrice",
        sold_date AS "soldDate",
        updated_on AS "updatedOn"
      FROM transactions
      ORDER BY updated_on DESC;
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
        sold_date
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING
        transaction_id AS "id",
        property_id AS "propertyId",
        status AS "status",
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
        cleanSoldDate
      ]
    );
    await prunePropertyTransactions(payload.property_id);
    return rows[0];
  },

  async delete(id: string) {
    await pool.query(`DELETE FROM transactions WHERE transaction_id = $1;`, [id]);
  }
};

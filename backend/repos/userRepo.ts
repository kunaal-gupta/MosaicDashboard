import { pool } from '../db.js';

export interface DBUser {
  userid: string;
  email: string;
  password_hash: string;
  full_name: string;
  phone_number?: string;
  company?: string;
  brokerage_name?: string;
  access_role: string;
  professional_role?: string;
  status: string;
  job_title?: string;
  location?: string;
  license_number: string;
  license_expiry?: string;
  internal_notes?: string;
  last_active?: string;
  created_at: string;
  updated_at: string;
  profile_photo: string;
}

export const UserRepo = {
  async getAll(): Promise<DBUser[]> {
    const { rows } = await pool.query(
      `SELECT * FROM users ORDER BY created_at DESC`
    );
    return rows;
  },

  async getUserById(userid: string): Promise<DBUser | null> {
    const { rows } = await pool.query(
      `SELECT * FROM users WHERE userid = $1`,
      [userid]
    );
    return rows[0] ?? null;
  },

  async create(data: Partial<DBUser>): Promise<DBUser> {
    const { rows } = await pool.query(
      `
      INSERT INTO users (
        email, password_hash, full_name, phone_number,
        company, brokerage_name, access_role, professional_role,
        status, job_title, location, license_number,
        license_expiry, internal_notes
      )
      VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14
      )
      RETURNING *
      `,
      [
        data.email,
        data.password_hash,
        data.full_name,
        data.phone_number,
        data.company,
        data.brokerage_name,
        data.access_role,
        data.professional_role,
        data.status ?? 'Active',
        data.job_title,
        data.location,
        data.license_number,
        data.license_expiry,
        data.internal_notes,
      ]
    );

    return rows[0];
  },

  async update(userid: string, data: Partial<DBUser>): Promise<DBUser> {
    const { rows } = await pool.query(
      `
      UPDATE users
      SET
        full_name = $1,
        phone_number = $2,
        company = $3,
        brokerage_name = $4,
        access_role = $5,
        professional_role = $6,
        status = $7,
        job_title = $8,
        location = $9,
        license_number = $10,
        license_expiry = $11,
        internal_notes = $12,
        updated_at = now()
      WHERE userid = $13
      RETURNING *
      `,
      [
        data.full_name,
        data.phone_number,
        data.company,
        data.brokerage_name,
        data.access_role,
        data.professional_role,
        data.status,
        data.job_title,
        data.location,
        data.license_number,
        data.license_expiry,
        data.internal_notes,
        userid,
      ]
    );

    return rows[0];
  },

    async delete(id: string): Promise<void> {
      await pool.query(
        `DELETE FROM users WHERE userid = $1`,
        [id]
      );
    }


};

export const getUserByEmail = async (email: string) => {
  const { rows } = await pool.query(
    `
    SELECT *
    FROM users
    WHERE LOWER(email) = LOWER($1)
    LIMIT 1
    `,
    [email]
  );

  return rows[0] ?? null;
};

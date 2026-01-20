import { pool } from '../db.js';

export interface DBUser {
  userid: string;
  email: string;
  full_name: string;
  phone_number?: string;
  company?: string;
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
        email, full_name, phone_number,
        company, access_role, professional_role,
        status, job_title, location, license_number,
        license_expiry, internal_notes, profile_photo)
      VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13
      )
      RETURNING *
      `,
      [
        data.email,
        data.full_name,
        data.phone_number,
        data.company,
        data.access_role,
        data.professional_role,
        data.status ?? 'Active',
        data.job_title,
        data.location,
        data.license_number,
        data.license_expiry,
        data.internal_notes,
        data.profile_photo, // ✅ ADD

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
          access_role = $4,
          professional_role = $5,
          status = $6,
          job_title = $7,
          location = $8,
          license_number = $9,
          license_expiry = $10,
          internal_notes = $11,
          profile_photo = COALESCE($12, profile_photo),
          updated_at = now()
        WHERE userid = $13
        RETURNING *

      `,
      [
        data.full_name,
        data.phone_number,
        data.company,
        data.access_role,
        data.professional_role,
        data.status,
        data.job_title,
        data.location,
        data.license_number,
        data.license_expiry,
        data.internal_notes,
        data.profile_photo ?? null, // ✅ ADD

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

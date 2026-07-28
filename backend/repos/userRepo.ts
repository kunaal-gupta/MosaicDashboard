import { pool } from '../db.js';
import {CreateUserInput} from "../types/user.types.js";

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
  is_active?: boolean;
  active_session_count?: number;
  created_at: string;
  updated_at: string;
  profile_photo: string;
  company_banner?: string;
}


async function generateNextUserId(client: any): Promise<string> {
  const result = await client.query(`
    SELECT userid
    FROM users
    ORDER BY userid DESC
    LIMIT 1
  `);

  if (result.rows.length === 0) {
    return 'U0000001';
  }

  const lastId = result.rows[0].userid; // e.g. U0000042
  const nextNumber = parseInt(lastId.substring(1), 10) + 1;

  return `U${nextNumber.toString().padStart(7, '0')}`;
}

export const UserRepo = {
  async getAll(): Promise<DBUser[]> {
    const { rows } = await pool.query(
      `SELECT u.*,
              EXISTS (
                SELECT 1 FROM public.auth_sessions s
                WHERE s.user_id = u.userid AND s.logout_at IS NULL AND s.revoked_at IS NULL
                  AND s.expires_at > now() AND s.last_seen_at >= now() - interval '5 minutes'
              ) AS is_active,
              (SELECT COUNT(*)::int FROM public.auth_sessions s
               WHERE s.user_id = u.userid AND s.logout_at IS NULL AND s.revoked_at IS NULL
                 AND s.expires_at > now() AND s.last_seen_at >= now() - interval '5 minutes') AS active_session_count
       FROM users u ORDER BY u.created_at DESC`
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

async create(user: CreateUserInput) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userid = await generateNextUserId(client);

    const { rows } = await client.query(
      `
      INSERT INTO users (
        userid,
        email,
        full_name,
        phone_number,
        company,
        access_role,
        professional_role,
        status,
        job_title,
        location,
        license_number,
        license_expiry,
        profile_photo,
        company_banner,
        internal_notes
      )
      VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15
      )
      RETURNING *
      `,
      [
        userid,
        user.email,
        user.fullName,
        user.phoneNumber,
        user.company,
        user.accessRole,
        user.professionalRole,
        user.status,
        user.jobTitle,
        user.location,
        user.licenseNumber,
        user.licenseExpiry,
        user.profilePhoto,
        user.companyBanner,
        user.internalNotes
      ]
    );

    await client.query('COMMIT');
    return rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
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
          company_banner = COALESCE($13, company_banner),
          updated_at = now()
        WHERE userid = $14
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
        data.company_banner ?? null,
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

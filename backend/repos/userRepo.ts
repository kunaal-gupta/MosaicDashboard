import { pool } from '../db.js';

export const getUserByEmail = async (email: string) => {
  const res = await pool.query(
    `SELECT users.full_name, userid, email, password_hash, access_role, status
     FROM public.users
     WHERE email = $1`,
    [email]
  );

  return res.rows[0];
};



export const deleteUserById = async (userId: string) => {
  const res = await pool.query(
    `DELETE FROM public.users WHERE userid = $1 RETURNING userid`,
    [userId]
  );
  return res.rowCount > 0;
};


export const getAllUsers = async () => {
  const res = await pool.query(`SELECT * FROM public.users`);
  return res.rows;

};
export const createUser = async (data: any) => {
  const res = await pool.query(
    `
    INSERT INTO public.users (email, password_hash, full_name, access_role, license_number)
    VALUES ($1,$2,$3,$4,$5)
    RETURNING *
    `,
    [
      data.email,
      data.password_hash,
      data.full_name,
      data.access_role,
      data.license_number
    ]
  );
  return res.rows[0];
};

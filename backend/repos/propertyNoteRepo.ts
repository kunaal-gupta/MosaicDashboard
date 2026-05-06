import { pool } from '../db.js';

export type PropertyNote = {
  id: string;
  propertyId: string;
  userId: string;
  note: string;
  createdAt: string;
  updatedAt: string;
};

const mapRow = (row: any): PropertyNote => ({
  id: row.id,
  propertyId: row.propertyId,
  userId: row.userId,
  note: row.note,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export const PropertyNoteRepo = {
  async listByUser(userId: string, propertyId?: string) {
    const params: string[] = [userId];
    const propertyFilter = propertyId ? 'AND pn.property_id = $2' : '';
    if (propertyId) params.push(propertyId);

    const { rows } = await pool.query(
      `
      SELECT
        pn.id,
        pn.property_id AS "propertyId",
        pn.user_id AS "userId",
        pn.note,
        pn.created_at AS "createdAt",
        pn.updated_at AS "updatedAt"
      FROM public.property_notes pn
      WHERE pn.user_id = $1
        ${propertyFilter}
      ORDER BY pn.updated_at DESC, pn.created_at DESC;
      `,
      params
    );

    return rows.map(mapRow);
  },

  async create(userId: string, propertyId: string, note: string) {
    const { rows } = await pool.query(
      `
      INSERT INTO public.property_notes (property_id, user_id, note)
      VALUES ($1, $2, $3)
      RETURNING
        id,
        property_id AS "propertyId",
        user_id AS "userId",
        note,
        created_at AS "createdAt",
        updated_at AS "updatedAt";
      `,
      [propertyId, userId, note]
    );

    return mapRow(rows[0]);
  },

  async update(userId: string, noteId: string, note: string) {
    const { rows } = await pool.query(
      `
      UPDATE public.property_notes
      SET note = $3,
          updated_at = now()
      WHERE id = $1
        AND user_id = $2
      RETURNING
        id,
        property_id AS "propertyId",
        user_id AS "userId",
        note,
        created_at AS "createdAt",
        updated_at AS "updatedAt";
      `,
      [noteId, userId, note]
    );

    return rows[0] ? mapRow(rows[0]) : null;
  },

  async remove(userId: string, noteId: string) {
    const { rowCount } = await pool.query(
      `
      DELETE FROM public.property_notes
      WHERE id = $1
        AND user_id = $2;
      `,
      [noteId, userId]
    );

    return (rowCount ?? 0) > 0;
  },
};

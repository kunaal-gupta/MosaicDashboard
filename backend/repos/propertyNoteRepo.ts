import { pool } from '../db.js';

export type PropertyNote = {
  id: string;
  propertyId: string;
  userId: string;
  agentName: string | null;
  company: string | null;
  title: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
};

const mapRow = (row: any): PropertyNote => ({
  id: row.id,
  propertyId: row.propertyId,
  userId: row.userId,
  agentName: row.agentName ?? null,
  company: row.company ?? null,
  title: row.title ?? null,
  note: row.note,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export const PropertyNoteRepo = {
  async listForViewer(userId: string, isSuperAdmin: boolean, propertyId?: string) {
    const params: string[] = [];
    const whereClauses: string[] = [];

    if (!isSuperAdmin) {
      params.push(userId);
      whereClauses.push(`pn.user_id = $${params.length}`);
    }

    if (propertyId) {
      params.push(propertyId);
      whereClauses.push(`pn.property_id = $${params.length}`);
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const { rows } = await pool.query(
      `
      SELECT
        pn.id,
        pn.property_id AS "propertyId",
        pn.user_id AS "userId",
        u.full_name AS "agentName",
        u.company,
        u.job_title AS "title",
        pn.note,
        pn.created_at AS "createdAt",
        pn.updated_at AS "updatedAt"
      FROM public.property_notes pn
      JOIN public.users u ON u.userid = pn.user_id
      ${whereSql}
      ORDER BY pn.updated_at DESC, pn.created_at DESC;
      `,
      params
    );

    return rows.map(mapRow);
  },

  async create(userId: string, propertyId: string, note: string) {
    const { rows } = await pool.query(
      `
      WITH inserted AS (
        INSERT INTO public.property_notes (property_id, user_id, note)
        VALUES ($1, $2, $3)
        RETURNING *
      )
      SELECT
        i.id,
        i.property_id AS "propertyId",
        i.user_id AS "userId",
        u.full_name AS "agentName",
        u.company,
        u.job_title AS "title",
        i.note,
        i.created_at AS "createdAt",
        i.updated_at AS "updatedAt"
      FROM inserted i
      JOIN public.users u ON u.userid = i.user_id;
      `,
      [propertyId, userId, note]
    );

    return mapRow(rows[0]);
  },

  async update(userId: string, noteId: string, note: string) {
    const { rows } = await pool.query(
      `
      WITH updated AS (
        UPDATE public.property_notes
        SET note = $3,
            updated_at = now()
        WHERE id = $1
          AND user_id = $2
        RETURNING *
      )
      SELECT
        u_note.id,
        u_note.property_id AS "propertyId",
        u_note.user_id AS "userId",
        usr.full_name AS "agentName",
        usr.company,
        usr.job_title AS "title",
        u_note.note,
        u_note.created_at AS "createdAt",
        u_note.updated_at AS "updatedAt"
      FROM updated u_note
      JOIN public.users usr ON usr.userid = u_note.user_id;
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

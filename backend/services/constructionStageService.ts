import { pool } from '../db.js';
import { ADVANCE_CONSTRUCTION_STAGES } from './constructionStageSchema.js';

export const parseConstructionStage = (value: unknown): number | null => {
  if (value === undefined || value === null || value === '') return null;
  const stage = Number(value);
  if (!Number.isInteger(stage) || stage < 1 || stage > 20) {
    throw new Error('Construction Stage must be an integer from 1 to 20');
  }
  return stage;
};

export const advanceConstructionStages = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Match the sync lock order and prevent concurrent replicas or edits from
    // progressing the same week twice or creating a newer snapshot mid-tick.
    await client.query('LOCK TABLE properties IN SHARE ROW EXCLUSIVE MODE');
    await client.query('LOCK TABLE transactions IN SHARE ROW EXCLUSIVE MODE');
    await client.query(ADVANCE_CONSTRUCTION_STAGES);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

import { pool } from '../db.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { Base44SyncService, SyncError } from '../services/base44SyncService.js';
import { loadAllBase44FloorPlans } from '../services/base44Preview.js';
import { createBase44SyncRouter } from './createBase44SyncRouter.js';
export const base44Sync = new Base44SyncService(pool, async () => {
  const token = process.env.BASE44_ACCESS_TOKEN;
  if (!token) throw new SyncError('Configure BASE44_ACCESS_TOKEN on the backend server.', 503);
  try {
    return await loadAllBase44FloorPlans(token);
  } catch {
    throw new SyncError(
      'Unable to fetch all Base44 floor plans. Check the server token, permissions, and connectivity.',
      502
    );
  }
});
export default createBase44SyncRouter(base44Sync, requireAuth, requireSuperAdmin);

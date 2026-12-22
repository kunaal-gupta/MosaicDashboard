import { adminNotifications } from "../services/adminNotifications.js";
import { pool } from "../db.js";
import { requireAuth, requireSuperAdmin } from "../middleware/auth.js";
import { createAdminNotificationsRouter } from "./createAdminNotificationsRouter.js";
export default createAdminNotificationsRouter(
  pool,
  requireAuth,
  requireSuperAdmin,
  adminNotifications.sendNow,
);

import { pool } from "../db.js";
import { requireAuth, requireSuperAdmin } from "../middleware/auth.js";
import { createAdminOverviewRouter } from "./createAdminOverviewRouter.js";
export default createAdminOverviewRouter(pool, requireAuth, requireSuperAdmin);

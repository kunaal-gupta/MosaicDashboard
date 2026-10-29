import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { createAgentClientsRouter } from "./createAgentClientsRouter.js";
export default createAgentClientsRouter(pool, requireAuth);

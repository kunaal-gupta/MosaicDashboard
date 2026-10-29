import { pool } from "../db.js";
import { sendAdminNotification } from "./emailService.js";
import { createAdminNotifications } from "./adminNotificationService.js";
export const adminNotifications = createAdminNotifications(
  pool,
  sendAdminNotification,
);

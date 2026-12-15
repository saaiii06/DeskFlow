import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import {
  listNotifications,
  markNotificationRead,
} from "../controllers/notification.controller.js";

const router = Router();

router.get("/notifications", authenticate, wrap(listNotifications));
router.patch("/notifications/:id/read", authenticate, wrap(markNotificationRead));

export default router;

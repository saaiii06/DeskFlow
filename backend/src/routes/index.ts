import { Router } from "express";
import authRoutes from "./auth.routes.js";
import dashboardRoutes from "./dashboard.routes.js";
import userRoutes from "./user.routes.js";
import searchRoutes from "./search.routes.js";
import ticketRoutes from "./ticket.routes.js";
import assetRoutes from "./asset.routes.js";
import applicationRoutes from "./application.routes.js";
import requestRoutes from "./request.routes.js";
import approvalRoutes from "./approval.routes.js";
import notificationRoutes from "./notification.routes.js";
import auditRoutes from "./audit.routes.js";

const router = Router();

router.use(authRoutes);
router.use(dashboardRoutes);
router.use(userRoutes);
router.use(searchRoutes);
router.use(ticketRoutes);
router.use(assetRoutes);
router.use(applicationRoutes);
router.use(requestRoutes);
router.use(approvalRoutes);
router.use(notificationRoutes);
router.use(auditRoutes);

export default router;

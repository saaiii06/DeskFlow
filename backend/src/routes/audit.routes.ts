import { Router } from "express";
import { authenticate, allowRoles } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import { listAuditLogs } from "../controllers/audit.controller.js";

const router = Router();

router.get("/audit-logs", authenticate, allowRoles("ADMIN"), wrap(listAuditLogs));

export default router;

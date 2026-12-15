import { Router } from "express";
import { authenticate, allowRoles } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import {
  decideApproval,
  listApprovals,
  provisionAccess,
} from "../controllers/approval.controller.js";

const router = Router();

router.get("/approvals", authenticate, allowRoles("MANAGER"), wrap(listApprovals));
router.patch("/approvals/:id", authenticate, allowRoles("MANAGER"), wrap(decideApproval));
router.patch(
  "/access-requests/:id/provision",
  authenticate,
  allowRoles("ADMIN", "IT_SUPPORT"),
  wrap(provisionAccess),
);

export default router;

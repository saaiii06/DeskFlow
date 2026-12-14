import { Router } from "express";
import { authenticate, allowRoles } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import { listApplications } from "../controllers/application.controller.js";

const router = Router();

router.get(
  "/applications",
  authenticate,
  allowRoles("ADMIN", "EMPLOYEE", "IT_SUPPORT"),
  wrap(listApplications),
);

export default router;

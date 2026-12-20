import { Router } from "express";
import { authenticate, allowRoles } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import {
  createUser,
  getEmployeeProfile,
  listUsers,
  resetUserPassword,
  updateUser,
} from "../controllers/user.controller.js";

const router = Router();

router.get("/users", authenticate, allowRoles("ADMIN", "MANAGER"), wrap(listUsers));
router.get(
  "/users/:id/profile",
  authenticate,
  allowRoles("ADMIN", "MANAGER"),
  wrap(getEmployeeProfile),
);
router.post("/users", authenticate, allowRoles("ADMIN"), wrap(createUser));
router.patch("/users/:id", authenticate, allowRoles("ADMIN"), wrap(updateUser));
router.post(
  "/users/:id/reset-password",
  authenticate,
  allowRoles("ADMIN"),
  wrap(resetUserPassword),
);

export default router;

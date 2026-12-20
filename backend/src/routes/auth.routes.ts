import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import { changePassword, login, me } from "../controllers/auth.controller.js";

const router = Router();

router.post("/auth/login", wrap(login));
router.get("/auth/me", authenticate, wrap(me));
router.patch("/auth/change-password", authenticate, wrap(changePassword));

export default router;

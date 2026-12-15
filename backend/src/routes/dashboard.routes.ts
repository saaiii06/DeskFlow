import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import { getDashboard } from "../controllers/dashboard.controller.js";

const router = Router();

router.get("/dashboard", authenticate, wrap(getDashboard));

export default router;

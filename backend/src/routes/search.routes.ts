import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import { globalSearch } from "../controllers/search.controller.js";

const router = Router();

router.get("/search", authenticate, wrap(globalSearch));

export default router;

import { Router } from "express";
import { authenticate, allowRoles } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import { allocateAsset, createAsset, listAssets } from "../controllers/asset.controller.js";

const router = Router();

router.get("/assets", authenticate, allowRoles("ADMIN", "IT_SUPPORT", "EMPLOYEE"), wrap(listAssets));
router.post("/assets", authenticate, allowRoles("ADMIN", "IT_SUPPORT"), wrap(createAsset));
router.post("/asset-requests/:id/allocate", authenticate, allowRoles("ADMIN", "IT_SUPPORT"), wrap(allocateAsset));

export default router;

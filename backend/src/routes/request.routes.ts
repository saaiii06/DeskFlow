import { Router } from "express";
import { authenticate, allowRoles } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import {
  createAccessRequest,
  createAssetRequest,
  listAssetRequests,
  listFulfillment,
} from "../controllers/request.controller.js";

const router = Router();

router.get("/asset-requests", authenticate, wrap(listAssetRequests));
router.post("/asset-requests", authenticate, allowRoles("EMPLOYEE"), wrap(createAssetRequest));
router.post("/access-requests", authenticate, allowRoles("EMPLOYEE"), wrap(createAccessRequest));
router.get("/fulfillment", authenticate, allowRoles("ADMIN", "IT_SUPPORT"), wrap(listFulfillment));

export default router;

import { Router } from "express";
import { authenticate, allowRoles } from "../middleware/auth.js";
import { wrap } from "../utils/helpers.js";
import {
  addTicketComment,
  createTicket,
  listTickets,
  updateTicket,
} from "../controllers/ticket.controller.js";

const router = Router();

router.get("/tickets", authenticate, wrap(listTickets));
router.post("/tickets", authenticate, allowRoles("EMPLOYEE"), wrap(createTicket));
router.patch("/tickets/:id", authenticate, allowRoles("ADMIN", "IT_SUPPORT"), wrap(updateTicket));
router.post("/tickets/:id/comments", authenticate, wrap(addTicketComment));

export default router;

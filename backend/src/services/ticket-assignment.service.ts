import {
  Ticket,
  User,
  type TicketDocument,
  type UserDocument,
} from "../models/index.js";
import { notify } from "../utils/helpers.js";

export async function assignTicket(ticket: TicketDocument) {
  const techs = await User.find({
    role: "IT_SUPPORT",
    isActive: true,
    available: true,
  });
  const eligible: Array<{ tech: UserDocument; count: number }> = [];

  for (const tech of techs) {
    if (
      tech.specialization.length &&
      !tech.specialization.includes(ticket.category)
    )
      continue;
    const count = await Ticket.countDocuments({
      assignee: tech._id,
      status: { $in: ["ASSIGNED", "IN_PROGRESS", "REOPENED"] },
    });
    if (count < tech.maxActiveTickets) eligible.push({ tech, count });
  }

  eligible.sort((a, b) => a.count - b.count);
  if (eligible[0]) {
    ticket.assignee = eligible[0].tech._id;
    ticket.status = "ASSIGNED";
    ticket.history.push({
      action: "ASSIGNED",
      detail: `Automatically assigned to ${eligible[0].tech.name}`,
    });
    await ticket.save();
    await notify(
      eligible[0].tech.id,
      "New ticket assigned",
      `${ticket.ticketNumber}: ${ticket.title}`,
      "success",
      "/tickets",
    );
  }
}

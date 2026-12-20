import {
  Ticket,
  User,
  type TicketDocument,
  type UserDocument,
} from "../models/index.js";
import { notify } from "../utils/helpers.js";

let assignmentRun: Promise<void> = Promise.resolve();

const priorityRank: Record<string, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

async function runPendingAssignment() {
  const pending = await Ticket.find({
    status: "OPEN",
    assignee: null,
  }).sort({ createdAt: 1 });

  pending.sort(
    (a, b) =>
      (priorityRank[a.priority] ?? 4) - (priorityRank[b.priority] ?? 4),
  );

  for (const pendingTicket of pending) {
    const technicians = await User.find({
      role: "IT_SUPPORT",
      isActive: true,
      available: true,
    }).sort({ _id: 1 });
    const eligible: Array<{
      technician: UserDocument;
      count: number;
    }> = [];

    for (const technician of technicians) {
      if (
        technician.specialization.length &&
        !technician.specialization.includes(pendingTicket.category)
      )
        continue;
      const count = await Ticket.countDocuments({
        assignee: technician._id,
        status: { $in: ["ASSIGNED", "IN_PROGRESS", "REOPENED"] },
      });
      if (count < technician.maxActiveTickets)
        eligible.push({ technician, count });
    }

    eligible.sort(
      (a, b) =>
        a.count - b.count ||
        String(a.technician._id).localeCompare(String(b.technician._id)),
    );
    const selected = eligible[0];
    if (!selected) continue;

    const assigned = await Ticket.findOneAndUpdate(
      { _id: pendingTicket._id, status: "OPEN", assignee: null },
      {
        $set: { assignee: selected.technician._id, status: "ASSIGNED" },
        $push: {
          history: {
            action: "ASSIGNED",
            detail: `Automatically assigned to ${selected.technician.name}`,
            createdAt: new Date(),
          },
        },
      },
      { new: true },
    );
    if (!assigned) continue;

    await notify(
      selected.technician.id,
      "New ticket assigned",
      `${assigned.ticketNumber}: ${assigned.title}`,
      "success",
      "/tickets",
    );
  }
}

export async function processPendingTicketAssignments() {
  const run = assignmentRun.then(runPendingAssignment, runPendingAssignment);
  assignmentRun = run.catch(() => undefined);
  await run;
}

export async function assignTicket(ticket: TicketDocument) {
  await processPendingTicketAssignments();
  const refreshed = await Ticket.findById(ticket._id);
  if (refreshed) {
    ticket.assignee = refreshed.assignee;
    ticket.status = refreshed.status;
  }
}

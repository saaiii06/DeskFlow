import { z } from "zod";
import { Ticket, User } from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";
import {
  assignTicket,
  processPendingTicketAssignments,
} from "../services/ticket-assignment.service.js";
import { audit, makeNumber, notify } from "../utils/helpers.js";

export async function listTickets(req: AuthRequest, res: Response) {
  const filter: Record<string, unknown> = {};
  if (req.user!.role === "EMPLOYEE") filter.requester = req.user!.id;
  else if (req.user!.role === "MANAGER") {
    const ids = await User.find({ reportingManager: req.user!.id }).distinct("_id");
    filter.requester = { $in: ids };
  } else if (req.user!.role === "IT_SUPPORT" && req.query.view !== "queue")
    filter.assignee = req.user!.id;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.search)
    filter.$or = [
      { title: { $regex: String(req.query.search), $options: "i" } },
      { ticketNumber: { $regex: String(req.query.search), $options: "i" } },
    ];
  const tickets = await Ticket.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("requester", "name email department")
    .populate("assignee", "name email");
  res.json({ tickets });
}

export async function createTicket(req: AuthRequest, res: Response) {
  const b = z
    .object({
      title: z.string().min(5).max(120),
      description: z.string().min(10),
      category: z.enum(["Hardware", "Software", "Network", "Access", "Other"]),
      priority: z.enum(["Low", "Medium", "High", "Critical"]).default("Medium"),
    })
    .parse(req.body);
  const due = new Date(
    Date.now() +
      { Critical: 4, High: 8, Medium: 24, Low: 48 }[b.priority] * 3600000,
  );
  const ticket = await Ticket.create({
    ...b,
    ticketNumber: makeNumber("DF"),
    requester: req.user!.id,
    dueAt: due,
    history: [
      { action: "CREATED", detail: "Ticket submitted", actor: req.user!.id },
    ],
  });
  await assignTicket(ticket);
  await notify(
    req.user!.id,
    "Ticket created",
    `${ticket.ticketNumber} has been created.`,
    "success",
    "/tickets",
  );
  await audit(req.user!.id, "CREATE", "TICKET", ticket.id, ticket.ticketNumber || "");
  res.status(201).json({ ticket });
}

export async function updateTicket(req: AuthRequest, res: Response) {
  const b = z
    .object({
      status: z.enum(["ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED", "REOPENED"]).optional(),
      priority: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      assignee: z.string().nullable().optional(),
      resolution: z.string().optional(),
    })
    .parse(req.body);
  const ticket = await Ticket.findById(req.params.id).populate("requester", "name");
  if (!ticket) return res.status(404).json({ message: "Ticket not found" });
  if (b.assignee) {
    const tech = await User.findOne({
      _id: b.assignee,
      role: "IT_SUPPORT",
      isActive: true,
    });
    if (!tech)
      return res
        .status(400)
        .json({ message: "Assignee must be an active IT Support user" });
    ticket.assignee = tech._id;
  } else if (b.assignee === null) ticket.assignee = null;
  if (b.status) ticket.status = b.status;
  if (b.priority) ticket.priority = b.priority;
  if (b.resolution !== undefined) ticket.resolution = b.resolution;
  ticket.history.push({
    action: "UPDATED",
    detail: `Ticket updated: ${Object.keys(b).join(", ")}`,
    actor: req.user!.id,
  });
  await ticket.save();
  await processPendingTicketAssignments();
  const requesterValue = ticket.requester as unknown as {
    id?: string;
    toString(): string;
  };
  const requester = requesterValue.id ?? requesterValue.toString();
  await notify(
    requester,
    "Ticket updated",
    `${ticket.ticketNumber} is now ${ticket.status.replace("_", " ")}.`,
    "info",
    "/tickets",
  );
  await audit(req.user!.id, "UPDATE", "TICKET", ticket.id, "Ticket updated");
  res.json({ ticket });
}

export async function addTicketComment(req: AuthRequest, res: Response) {
  const b = z
    .object({
      body: z.string().min(1).max(2000),
      internal: z.boolean().default(false),
    })
    .parse(req.body);
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) return res.status(404).json({ message: "Ticket not found" });
  const isSupport = ["ADMIN", "IT_SUPPORT"].includes(req.user!.role);
  if (b.internal && !isSupport)
    return res
      .status(403)
      .json({ message: "Internal notes are restricted to support" });
  if (req.user!.role === "EMPLOYEE" && ticket.requester.toString() !== req.user!.id)
    return res.status(403).json({ message: "Not your ticket" });
  if (req.user!.role === "MANAGER") {
    const requester = await User.findOne({
      _id: ticket.requester,
      reportingManager: req.user!.id,
    }).select("_id");
    if (!requester)
      return res.status(403).json({
        message: "You can only access tickets from your direct reports",
      });
    return res.status(403).json({
      message:
        "Managers have read-only ticket access. Use Approvals to decide service requests.",
    });
  }
  ticket.comments.push({
    author: req.user!.id,
    body: b.body,
    internal: b.internal,
    createdAt: new Date(),
  } as never);
  ticket.history.push({
    action: "COMMENTED",
    detail: b.internal ? "Internal note added" : "Comment added",
    actor: req.user!.id,
  });
  await ticket.save();
  res.status(201).json({ ticket });
}

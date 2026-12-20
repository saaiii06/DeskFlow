import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import {
  Asset,
  AuditLog,
  ServiceRequest,
  Ticket,
  User,
} from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";
import { audit, safeUser } from "../utils/helpers.js";
import { processPendingTicketAssignments } from "../services/ticket-assignment.service.js";

export async function listUsers(req: AuthRequest, res: Response) {
  const filter: Record<string, unknown> = {};
  if (req.user!.role === "MANAGER") filter.reportingManager = req.user!.id;
  const users = await User.find(filter)
    .select("-password")
    .populate("reportingManager", "name");
  res.json({ users: users.map(safeUser) });
}

export async function createUser(req: AuthRequest, res: Response) {
  const b = z
    .object({
      name: z.string().trim().min(2),
      email: z.string().trim().email(),
      password: z.string().min(8),
      role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE", "IT_SUPPORT"]),
      department: z.string().trim().default("Engineering"),
      designation: z.string().trim().default("Team Member"),
      reportingManager: z.string().nullable().optional(),
      specialization: z.array(z.string()).optional(),
    })
    .parse(req.body);
  const email = b.email.toLowerCase();
  if (await User.exists({ email }))
    return res
      .status(409)
      .json({ message: "An account with this work email already exists." });
  if (b.role === "EMPLOYEE" && !b.reportingManager)
    return res
      .status(400)
      .json({ message: "Please assign a reporting manager to this employee." });
  if (b.reportingManager) {
    const m = await User.findById(b.reportingManager);
    if (!m || m.role !== "MANAGER" || !m.isActive)
      return res.status(400).json({ message: "Select an active manager." });
  }
  const employeeId = `${b.role === "MANAGER" ? "MGR" : b.role === "IT_SUPPORT" ? "ITS" : b.role === "ADMIN" ? "ADM" : "EMP"}-${new mongoose.Types.ObjectId().toString().slice(-8).toUpperCase()}`;
  const user = await User.create({
    ...b,
    email,
    employeeId,
    password: await bcrypt.hash(b.password, 12),
    mustChangePassword: true,
  });
  await audit(req.user!.id, "CREATE", "USER", user.id, `Created ${user.email}`);
  res.status(201).json({ user: safeUser(user) });
}

export async function resetUserPassword(req: AuthRequest, res: Response) {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  const temporaryPassword = randomBytes(18).toString("base64url");
  user.password = await bcrypt.hash(temporaryPassword, 12);
  user.mustChangePassword = true;
  await user.save();
  await audit(
    req.user!.id,
    "RESET_PASSWORD",
    "USER",
    user.id,
    `Reset password for ${user.email}`,
  );

  res.json({
    temporaryPassword,
    user: { id: user.id, name: user.name, email: user.email },
  });
}

export async function updateUser(req: AuthRequest, res: Response) {
  const b = z
    .object({
      name: z.string().trim().min(2).optional(),
      email: z.string().trim().email().optional(),
      department: z.string().trim().optional(),
      designation: z.string().trim().optional(),
      role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE", "IT_SUPPORT"]).optional(),
      reportingManager: z.string().nullable().optional(),
      isActive: z.boolean().optional(),
      available: z.boolean().optional(),
      specialization: z.array(z.string()).optional(),
      maxActiveTickets: z.number().int().min(1).max(50).optional(),
    })
    .parse(req.body);
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  const updates: Record<string, unknown> = { ...b };
  if (b.email) updates.email = b.email.toLowerCase();
  const role = b.role ?? user.role;
  const reportingManager =
    b.reportingManager === undefined
      ? user.reportingManager?.toString()
      : b.reportingManager;

  if (role === "EMPLOYEE" && !reportingManager)
    return res
      .status(400)
      .json({ message: "Please assign a reporting manager to this employee." });
  if (role !== "EMPLOYEE" && b.role) updates.reportingManager = null;
  if (role === "EMPLOYEE" && reportingManager) {
    const m = await User.findById(reportingManager);
    if (!m || m.id === user.id || m.role !== "MANAGER" || !m.isActive)
      return res.status(400).json({ message: "Invalid reporting manager" });
  }

  const u = await User.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!u) return res.status(404).json({ message: "User not found" });
  await audit(req.user!.id, "UPDATE", "USER", u.id, "Updated user profile");
  if (
    u.role === "IT_SUPPORT" &&
    (b.available !== undefined ||
      b.maxActiveTickets !== undefined ||
      b.isActive !== undefined ||
      b.role !== undefined ||
      b.specialization !== undefined)
  )
    await processPendingTicketAssignments();
  res.json({ user: safeUser(u) });
}

export async function getEmployeeProfile(req: AuthRequest, res: Response) {
  const employee = await User.findById(req.params.id).populate(
    "reportingManager",
    "name email",
  );
  if (!employee) return res.status(404).json({ message: "Employee not found" });

  const reportingManagerId =
    (employee.reportingManager as any)?._id?.toString() ||
    employee.reportingManager?.toString();
  if (
    req.user!.role === "MANAGER" &&
    reportingManagerId !== req.user!.id
  ) {
    return res.status(403).json({
      message: "You can only view profiles for employees on your team",
    });
  }

  const [assets, requests, tickets] = await Promise.all([
    Asset.find({ assignedTo: employee._id })
      .sort({ updatedAt: -1 })
      .select("assetTag name category brand model serialNumber status assignedTo createdAt updatedAt"),
    ServiceRequest.find({ requester: employee._id })
      .sort({ createdAt: -1 })
      .populate("manager", "name")
      .populate("fulfilledBy", "name")
      .populate("asset", "assetTag name"),
    Ticket.find({ requester: employee._id })
      .sort({ createdAt: -1 })
      .populate("assignee", "name email")
      .populate("history.actor", "name")
      .populate("comments.author", "name"),
  ]);

  const applications = requests
    .filter(
      (request) =>
        request.kind === "ACCESS" &&
        request.status === "COMPLETED",
    )
    .map((request) => ({
      id: request.id,
      name: request.item,
      accessRole: request.accessLevel,
      status: "Active",
      fulfilledAt: request.fulfilledAt,
      updatedAt: (request as any).updatedAt,
    }));

  const ticketIds = tickets.map((ticket) => ticket.id);
  const requestIds = requests.map((request) => request.id);
  const auditLogs = await AuditLog.find({
    $or: [
      { actor: employee._id },
      { entityId: { $in: [employee.id, ...ticketIds, ...requestIds] } },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("actor", "name");

  const activity: any[] = [
    ...requests.flatMap((request) => {
      const events: any[] = [
        {
          id: `${request.id}-created`,
          type: "REQUEST",
          title: `Raised ${request.kind === "ASSET" ? "asset" : "application access"} request`,
          detail: `${request.requestNumber}: ${request.item}${request.accessLevel ? ` (${request.accessLevel})` : ""}`,
          status: request.status,
          createdAt: (request as any).createdAt,
        },
      ];
      if (request.decidedAt) {
        events.push({
          id: `${request.id}-decided`,
          type: "REQUEST",
          title: `Request ${request.status === "APPROVED" || request.status === "COMPLETED" ? "approved" : "rejected"}`,
          detail: request.decisionReason || request.requestNumber,
          status: request.status,
          createdAt: (request as any).decidedAt,
        });
      }
      if (request.fulfilledAt) {
        events.push({
          id: `${request.id}-fulfilled`,
          type: request.kind,
          title: request.kind === "ASSET" ? "Asset assigned" : "Application access provisioned",
          detail: request.requestNumber,
          status: request.status,
          createdAt: request.fulfilledAt,
        });
      }
      return events;
    }),
    ...assets.map((asset) => ({
      id: `${asset.id}-assignment`,
      type: "ASSET",
      title: "Asset assignment",
      detail: `${asset.name} (${asset.assetTag})`,
      status: asset.status,
      createdAt: (asset as any).updatedAt,
    })),
    ...tickets.flatMap((ticket) =>
      (ticket.history || []).map((entry: any, index: number) => ({
        id: `${ticket.id}-history-${index}`,
        type: "TICKET",
        title: entry.action,
        detail: `${ticket.ticketNumber}: ${entry.detail}`,
        status: ticket.status,
        createdAt: entry.createdAt,
      })),
    ),
    ...auditLogs.map((log) => ({
      id: log.id,
      type: "AUDIT",
      title: log.action,
      detail: `${log.entity}: ${log.detail}`,
      status: "",
      createdAt: (log as any).createdAt,
    })),
  ].sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() -
      new Date(a.createdAt || 0).getTime(),
  );

  res.json({
    employee: {
      ...safeUser(employee),
      createdAt: (employee as any).createdAt,
      reportingManager: employee.reportingManager
        ? {
            id: (employee.reportingManager as any).id,
            name: (employee.reportingManager as any).name,
            email: (employee.reportingManager as any).email,
          }
        : null,
    },
    assets,
    applications,
    tickets,
    requests,
    activity,
  });
}

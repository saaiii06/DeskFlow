import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { User } from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";
import { audit, safeUser } from "../utils/helpers.js";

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
  });
  await audit(req.user!.id, "CREATE", "USER", user.id, `Created ${user.email}`);
  res.status(201).json({ user: safeUser(user) });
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
  res.json({ user: safeUser(u) });
}

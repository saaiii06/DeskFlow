import { Router } from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import {
  User,
  Ticket,
  Asset,
  ServiceRequest,
  Application,
  Notification,
  AuditLog,
} from "./models/index.js";
import {
  authenticate,
  allowRoles,
  type AuthRequest,
} from "./middleware/auth.js";
import { makeNumber, notify, audit } from "./utils/helpers.js";
const router = Router();
const wrap =
  (fn: (req: AuthRequest, res: any) => Promise<any>) =>
  (req: any, res: any, next: any) =>
    Promise.resolve(fn(req, res)).catch(next);
const safeUser = (u: any) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  department: u.department,
  designation: u.designation,
  employeeId: u.employeeId,
  reportingManager: u.reportingManager,
  isActive: u.isActive,
});
router.post(
  "/auth/login",
  wrap(async (req, res) => {
    const body = z
      .object({ email: z.string().email(), password: z.string().min(1) })
      .parse(req.body);
    const user = await User.findOne({ email: body.email.toLowerCase() }).select(
      "+password",
    );
    if (
      !user ||
      !user.isActive ||
      !(await bcrypt.compare(body.password, user.password))
    )
      return res.status(401).json({ message: "Invalid email or password" });
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET!, {
      expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as any,
    });
    return res.json({ token, user: safeUser(user) });
  }),
);
router.get(
  "/auth/me",
  authenticate,
  wrap(async (req: AuthRequest, res) => {
    const u = await User.findById(req.user!.id).populate(
      "reportingManager",
      "name email",
    );
    res.json({ user: safeUser(u) });
  }),
);
router.get(
  "/dashboard",
  authenticate,
  wrap(async (req: AuthRequest, res) => {
    const role = req.user!.role,
      id = req.user!.id;
    let scope: any = {};
    if (role === "EMPLOYEE") scope = { requester: id };
    if (role === "IT_SUPPORT") scope = { assignee: id };
    if (role === "MANAGER") {
      const team = await User.find({ reportingManager: id }).select("_id");
      scope = { requester: { $in: team.map((x) => x._id) } };
    }
    const [
      ticketCounts,
      requests,
      assets,
      users,
      unassigned,
      notifications,
      assignedAssets,
      teamMembers,
    ] = await Promise.all([
      Ticket.aggregate([
        {
          $match:
            role === "IT_SUPPORT"
              ? { assignee: new mongoose.Types.ObjectId(id) }
              : scope,
        },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      ServiceRequest.find(
        role === "MANAGER"
          ? { manager: id }
          : role === "EMPLOYEE"
            ? { requester: id }
            : {},
      )
        .sort({ createdAt: -1 })
        .limit(6)
        .populate("requester", "name")
        .populate("manager", "name")
        .populate("asset", "assetTag name"),
      Asset.countDocuments({ status: "AVAILABLE" }),
      User.countDocuments({ role: "EMPLOYEE", isActive: true }),
      Ticket.countDocuments({
        assignee: null,
        status: { $in: ["OPEN", "REOPENED"] },
      }),
      Notification.countDocuments({ user: id, read: false }),
      Asset.countDocuments({ assignedTo: id, status: "ALLOCATED" }),
      User.countDocuments({ reportingManager: id, isActive: true }),
    ]);
    const tickets = await Ticket.find(
      role === "EMPLOYEE"
        ? { requester: id }
        : role === "MANAGER"
          ? scope
          : role === "IT_SUPPORT"
            ? { assignee: id }
            : {},
    )
      .sort({ createdAt: -1 })
      .limit(6)
      .populate("requester", "name")
      .populate("assignee", "name");
    const activityStart = new Date();
    activityStart.setDate(activityStart.getDate() - 6);
    activityStart.setHours(0, 0, 0, 0);
    const activity =
      role === "ADMIN" || role === "IT_SUPPORT"
        ? await Ticket.aggregate([
            {
              $match: {
                createdAt: { $gte: activityStart },
                ...(role === "IT_SUPPORT"
                  ? { assignee: new mongoose.Types.ObjectId(id) }
                  : {}),
              },
            },
            {
              $group: {
                _id: {
                  $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
                },
                tickets: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
          ])
        : [];
    const activityByDay = new Map<string, number>(
      activity.map((x: any) => [x._id, Number(x.tickets)] as [string, number]),
    );
    const serviceDeskActivity = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(activityStart);
      d.setDate(d.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      return {
        day: d.toLocaleDateString("en-US", { weekday: "short" }),
        tickets: activityByDay.get(key) || 0,
      };
    });
    res.json({
      stats: {
        tickets: ticketCounts.reduce(
          (a, x) => ({ ...a, [x._id]: x.count }),
          {},
        ),
        availableAssets: assets,
        employees: users,
        unassigned,
        unreadNotifications: notifications,
        myAssets: assignedAssets,
        teamMembers,
        pendingApprovals: await ServiceRequest.countDocuments({
          status: "PENDING_APPROVAL",
          ...(role === "MANAGER" ? { manager: id } : {}),
        }),
      },
      recentTickets: tickets,
      recentRequests: requests,
      serviceDeskActivity,
    });
  }),
);
router.get(
  "/users",
  authenticate,
  allowRoles("ADMIN", "MANAGER"),
  wrap(async (req: AuthRequest, res) => {
    const filter: any = {};
    if (req.user!.role === "MANAGER") filter.reportingManager = req.user!.id;
    const users = await User.find(filter)
      .select("-password")
      .populate("reportingManager", "name");
    res.json({ users: users.map(safeUser) });
  }),
);
router.post(
  "/users",
  authenticate,
  allowRoles("ADMIN"),
  wrap(async (req, res) => {
    const b = z
      .object({
        name: z.string().trim().min(2),
        email: z.string().trim().email(),
        password: z.string().min(8),
        role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE", "IT_SUPPORT"]),
        department: z.string().trim().default("Engineering"),
        designation: z.string().trim().default("Team Member"),
        employeeId: z.string().trim().optional(),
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
        .json({
          message: "Please assign a reporting manager to this employee.",
        });
    if (b.reportingManager) {
      const m = await User.findById(b.reportingManager);
      if (!m || m.role !== "MANAGER" || !m.isActive)
        return res.status(400).json({ message: "Select an active manager." });
    }
    const employeeId =
      b.employeeId ||
      `${b.role === "MANAGER" ? "MGR" : b.role === "IT_SUPPORT" ? "ITS" : b.role === "ADMIN" ? "ADM" : "EMP"}-${new mongoose.Types.ObjectId().toString().slice(-8).toUpperCase()}`;
    const user = await User.create({
      ...b,
      email,
      employeeId,
      password: await bcrypt.hash(b.password, 12),
    });
    await audit(
      (req as AuthRequest).user!.id,
      "CREATE",
      "USER",
      user.id,
      `Created ${user.email}`,
    );
    res.status(201).json({ user: safeUser(user) });
  }),
);
router.patch(
  "/users/:id",
  authenticate,
  allowRoles("ADMIN"),
  wrap(async (req, res) => {
    const b = z
      .object({
        name: z.string().min(2).optional(),
        department: z.string().optional(),
        designation: z.string().optional(),
        role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE", "IT_SUPPORT"]).optional(),
        reportingManager: z.string().nullable().optional(),
        isActive: z.boolean().optional(),
        available: z.boolean().optional(),
        specialization: z.array(z.string()).optional(),
        maxActiveTickets: z.number().int().min(1).max(50).optional(),
      })
      .parse(req.body);
    if (b.reportingManager) {
      const m = await User.findById(b.reportingManager);
      if (!m || m.role !== "MANAGER" || !m.isActive)
        return res.status(400).json({ message: "Invalid reporting manager" });
    }
    const u = await User.findByIdAndUpdate(req.params.id, b, {
      new: true,
      runValidators: true,
    });
    if (!u) return res.status(404).json({ message: "User not found" });
    await audit(
      (req as AuthRequest).user!.id,
      "UPDATE",
      "USER",
      u.id,
      "Updated user profile",
    );
    res.json({ user: safeUser(u) });
  }),
);
router.get(
  "/search",
  authenticate,
  wrap(async (req: AuthRequest, res) => {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) return res.json({ results: [] });
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const role = req.user!.role;
    const results: any[] = [];
    let ticketFilter: any = { $or: [{ title: rx }, { ticketNumber: rx }] };
    if (role === "EMPLOYEE") ticketFilter.requester = req.user!.id;
    else if (role === "MANAGER") {
      const ids = await User.find({ reportingManager: req.user!.id }).distinct(
        "_id",
      );
      ticketFilter.requester = { $in: ids };
    }
    const tickets = await Ticket.find(ticketFilter)
      .select("title ticketNumber status")
      .limit(5);
    tickets.forEach((t: any) =>
      results.push({
        type: "Ticket",
        label: t.title,
        detail: `${t.ticketNumber} · ${t.status.replace("_", " ")}`,
        path: `/tickets?search=${encodeURIComponent(q)}`,
      }),
    );
    if (role === "ADMIN" || role === "MANAGER") {
      const userFilter: any = {
        $or: [{ name: rx }, { email: rx }, { department: rx }],
      };
      if (role === "MANAGER") userFilter.reportingManager = req.user!.id;
      const people = await User.find(userFilter)
        .select("name email role")
        .limit(4);
      people.forEach((u: any) =>
        results.push({
          type: "Person",
          label: u.name,
          detail: `${u.email} · ${u.role.replace("_", " ")}`,
          path: `/people?search=${encodeURIComponent(q)}`,
        }),
      );
    }
    const apps = ["ADMIN", "EMPLOYEE", "IT_SUPPORT"].includes(role)
      ? await Application.find({
          active: true,
          $or: [{ name: rx }, { category: rx }, { description: rx }],
        })
          .select("name category")
          .limit(4)
      : [];
    const assetsFound = ["ADMIN", "EMPLOYEE", "IT_SUPPORT"].includes(role)
      ? await Asset.find(
          role === "EMPLOYEE"
            ? {
                assignedTo: req.user!.id,
                $or: [{ name: rx }, { assetTag: rx }, { category: rx }],
              }
            : { $or: [{ name: rx }, { assetTag: rx }, { category: rx }] },
        )
          .select("name assetTag category")
          .limit(4)
      : [];
    apps.forEach((a: any) =>
      results.push({
        type: "Application",
        label: a.name,
        detail: a.category || "Application catalog",
        path: `/applications?search=${encodeURIComponent(q)}`,
      }),
    );
    assetsFound.forEach((a: any) =>
      results.push({
        type: "Asset",
        label: a.name,
        detail: `${a.assetTag} · ${a.category}`,
        path: `/assets?search=${encodeURIComponent(q)}`,
      }),
    );
    res.json({ results: results.slice(0, 12) });
  }),
);
router.get(
  "/tickets",
  authenticate,
  wrap(async (req: AuthRequest, res) => {
    const f: any = {};
    if (req.user!.role === "EMPLOYEE") f.requester = req.user!.id;
    else if (req.user!.role === "MANAGER") {
      const ids = await User.find({ reportingManager: req.user!.id }).distinct(
        "_id",
      );
      f.requester = { $in: ids };
    } else if (req.user!.role === "IT_SUPPORT" && req.query.view !== "queue")
      f.assignee = req.user!.id;
    if (req.query.status) f.status = req.query.status;
    if (req.query.priority) f.priority = req.query.priority;
    if (req.query.search)
      f.$or = [
        { title: { $regex: String(req.query.search), $options: "i" } },
        { ticketNumber: { $regex: String(req.query.search), $options: "i" } },
      ];
    const tickets = await Ticket.find(f)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("requester", "name email department")
      .populate("assignee", "name email");
    res.json({ tickets });
  }),
);
async function assignTicket(ticket: any) {
  const techs = await User.find({
    role: "IT_SUPPORT",
    isActive: true,
    available: true,
  });
  const eligible = [] as any[];
  for (const t of techs) {
    if (t.specialization.length && !t.specialization.includes(ticket.category))
      continue;
    const count = await Ticket.countDocuments({
      assignee: t._id,
      status: { $in: ["ASSIGNED", "IN_PROGRESS", "REOPENED"] },
    });
    if (count < t.maxActiveTickets) eligible.push({ tech: t, count });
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
router.post(
  "/tickets",
  authenticate,
  allowRoles("EMPLOYEE"),
  wrap(async (req: AuthRequest, res) => {
    const b = z
      .object({
        title: z.string().min(5).max(120),
        description: z.string().min(10),
        category: z.enum([
          "Hardware",
          "Software",
          "Network",
          "Access",
          "Other",
        ]),
        priority: z
          .enum(["Low", "Medium", "High", "Critical"])
          .default("Medium"),
      })
      .parse(req.body);
    const due = new Date(
      Date.now() +
        { Critical: 4, High: 8, Medium: 24, Low: 48 }[b.priority] * 3600000,
    );
    const t = await Ticket.create({
      ...b,
      ticketNumber: makeNumber("DF"),
      requester: req.user!.id,
      dueAt: due,
      history: [
        { action: "CREATED", detail: "Ticket submitted", actor: req.user!.id },
      ],
    });
    await assignTicket(t);
    await notify(
      req.user!.id,
      "Ticket created",
      `${t.ticketNumber} has been created.`,
      "success",
      "/tickets",
    );
    await audit(req.user!.id, "CREATE", "TICKET", t.id, t.ticketNumber);
    res.status(201).json({ ticket: t });
  }),
);
router.patch(
  "/tickets/:id",
  authenticate,
  allowRoles("ADMIN", "IT_SUPPORT"),
  wrap(async (req: AuthRequest, res) => {
    const b = z
      .object({
        status: z
          .enum(["ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED", "REOPENED"])
          .optional(),
        priority: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
        assignee: z.string().nullable().optional(),
        resolution: z.string().optional(),
      })
      .parse(req.body);
    const t = await Ticket.findById(req.params.id).populate(
      "requester",
      "name",
    );
    if (!t) return res.status(404).json({ message: "Ticket not found" });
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
      t.assignee = tech._id;
    } else if (b.assignee === null) t.assignee = null;
    if (b.status) t.status = b.status;
    if (b.priority) t.priority = b.priority;
    if (b.resolution !== undefined) t.resolution = b.resolution;
    t.history.push({
      action: "UPDATED",
      detail: `Ticket updated: ${Object.keys(b).join(", ")}`,
      actor: req.user!.id,
    });
    await t.save();
    await notify(
      (t.requester as any).id,
      "Ticket updated",
      `${t.ticketNumber} is now ${t.status.replace("_", " ")}.`,
      "info",
      "/tickets",
    );
    await audit(req.user!.id, "UPDATE", "TICKET", t.id, "Ticket updated");
    res.json({ ticket: t });
  }),
);
router.post(
  "/tickets/:id/comments",
  authenticate,
  wrap(async (req: AuthRequest, res) => {
    const b = z
      .object({
        body: z.string().min(1).max(2000),
        internal: z.boolean().default(false),
      })
      .parse(req.body);
    const t = await Ticket.findById(req.params.id);
    if (!t) return res.status(404).json({ message: "Ticket not found" });
    const isSupport = ["ADMIN", "IT_SUPPORT"].includes(req.user!.role);
    if (b.internal && !isSupport)
      return res
        .status(403)
        .json({ message: "Internal notes are restricted to support" });
    if (
      req.user!.role === "EMPLOYEE" &&
      t.requester.toString() !== req.user!.id
    )
      return res.status(403).json({ message: "Not your ticket" });
    if (req.user!.role === "MANAGER") {
      const requester = await User.findOne({
        _id: t.requester,
        reportingManager: req.user!.id,
      }).select("_id");
      if (!requester)
        return res
          .status(403)
          .json({
            message: "You can only access tickets from your direct reports",
          });
      return res
        .status(403)
        .json({
          message:
            "Managers have read-only ticket access. Use Approvals to decide service requests.",
        });
    }
    t.comments.push({
      author: req.user!.id,
      body: b.body,
      internal: b.internal,
      createdAt: new Date(),
    } as any);
    t.history.push({
      action: "COMMENTED",
      detail: b.internal ? "Internal note added" : "Comment added",
      actor: req.user!.id,
    });
    await t.save();
    res.status(201).json({ ticket: t });
  }),
);
router.get(
  "/asset-requests",
  authenticate,
  wrap(async (req: AuthRequest, res) => {
    const f: any = {};
    if (req.user!.role === "EMPLOYEE") f.requester = req.user!.id;
    if (req.user!.role === "MANAGER") f.manager = req.user!.id;
    const requests = await ServiceRequest.find(f)
      .sort({ createdAt: -1 })
      .populate("requester", "name email department")
      .populate("manager", "name")
      .populate("asset", "assetTag name");
    res.json({ requests });
  }),
);
router.post(
  "/asset-requests",
  authenticate,
  allowRoles("EMPLOYEE"),
  wrap(async (req: AuthRequest, res) => {
    const b = z
      .object({ item: z.string().min(2), justification: z.string().min(10) })
      .parse(req.body);
    const u = await User.findById(req.user!.id);
    if (!u?.reportingManager)
      return res
        .status(400)
        .json({
          message: "Your account has no reporting manager. Contact Admin.",
        });
    const r = await ServiceRequest.create({
      requestNumber: makeNumber("REQ"),
      requester: u._id,
      manager: u.reportingManager,
      kind: "ASSET",
      item: b.item,
      justification: b.justification,
    });
    await notify(
      u.reportingManager.toString(),
      "Approval required",
      `${u.name} requested ${b.item}.`,
      "warning",
      "/approvals",
    );
    res.status(201).json({ request: r });
  }),
);
router.get(
  "/assets",
  authenticate,
  allowRoles("ADMIN", "IT_SUPPORT", "EMPLOYEE"),
  wrap(async (req: AuthRequest, res) => {
    const f: any = {};
    if (req.user!.role === "EMPLOYEE") f.assignedTo = req.user!.id;
    const assets = await Asset.find(f)
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 });
    res.json({ assets });
  }),
);
router.post(
  "/assets",
  authenticate,
  allowRoles("ADMIN", "IT_SUPPORT"),
  wrap(async (req, res) => {
    const b = z
      .object({
        name: z.string().min(2),
        category: z.string().min(2),
        brand: z.string().optional(),
        model: z.string().optional(),
        serialNumber: z.string().optional(),
        warrantyExpiry: z.string().optional(),
      })
      .parse(req.body);
    const a = await Asset.create({
      ...b,
      assetTag: makeNumber("AST"),
      warrantyExpiry: b.warrantyExpiry ? new Date(b.warrantyExpiry) : undefined,
    });
    res.status(201).json({ asset: a });
  }),
);
router.post(
  "/asset-requests/:id/allocate",
  authenticate,
  allowRoles("ADMIN", "IT_SUPPORT"),
  wrap(async (req: AuthRequest, res) => {
    const b = z.object({ assetId: z.string() }).parse(req.body);
    const r = await ServiceRequest.findById(req.params.id);
    if (!r || r.kind !== "ASSET" || r.status !== "APPROVED")
      return res
        .status(400)
        .json({ message: "Request must be approved before allocation" });
    const asset = await Asset.findOneAndUpdate(
      { _id: b.assetId, status: "AVAILABLE" },
      { $set: { status: "ALLOCATED", assignedTo: r.requester } },
      { new: true },
    );
    if (!asset)
      return res.status(409).json({ message: "Asset is no longer available" });
    r.asset = asset._id;
    r.status = "COMPLETED";
    r.fulfilledBy = req.user!.id;
    r.fulfilledAt = new Date();
    await r.save();
    await notify(
      r.requester.toString(),
      "Asset allocated",
      `${asset.name} (${asset.assetTag}) has been allocated.`,
      "success",
      "/assets",
    );
    res.json({ request: r, asset });
  }),
);
router.get(
  "/applications",
  authenticate,
  allowRoles("ADMIN", "EMPLOYEE", "IT_SUPPORT"),
  wrap(async (_req, res) =>
    res.json({
      applications: await Application.find({ active: true }).sort({ name: 1 }),
    }),
  ),
);
router.post(
  "/access-requests",
  authenticate,
  allowRoles("EMPLOYEE"),
  wrap(async (req: AuthRequest, res) => {
    const b = z
      .object({
        applicationId: z.string(),
        accessLevel: z.string(),
        justification: z.string().min(10),
      })
      .parse(req.body);
    const [u, app] = await Promise.all([
      User.findById(req.user!.id),
      Application.findById(b.applicationId),
    ]);
    if (!u?.reportingManager)
      return res
        .status(400)
        .json({
          message: "Your account has no reporting manager. Contact Admin.",
        });
    if (!app || !app.accessLevels.includes(b.accessLevel))
      return res
        .status(400)
        .json({ message: "Invalid application or access level" });
    const r = await ServiceRequest.create({
      requestNumber: makeNumber("REQ"),
      requester: u._id,
      manager: u.reportingManager,
      kind: "ACCESS",
      item: app.name,
      accessLevel: b.accessLevel,
      justification: b.justification,
    });
    await notify(
      u.reportingManager.toString(),
      "Approval required",
      `${u.name} requested ${b.accessLevel} access to ${app.name}.`,
      "warning",
      "/approvals",
    );
    res.status(201).json({ request: r });
  }),
);
router.get(
  "/fulfillment",
  authenticate,
  allowRoles("ADMIN", "IT_SUPPORT"),
  wrap(async (_req, res) => {
    const requests = await ServiceRequest.find({ status: "APPROVED" })
      .sort({ createdAt: 1 })
      .populate("requester", "name email department");
    const assets = await Asset.find({ status: "AVAILABLE" }).select(
      "assetTag name category",
    );
    res.json({ requests, assets });
  }),
);
router.get(
  "/approvals",
  authenticate,
  allowRoles("MANAGER"),
  wrap(async (req: AuthRequest, res) => {
    const f: any =
      req.user!.role === "MANAGER" ? { manager: req.user!.id } : {};
    const requests = await ServiceRequest.find(f)
      .sort({ createdAt: -1 })
      .populate("requester", "name email department")
      .populate("manager", "name");
    res.json({ requests });
  }),
);
router.patch(
  "/approvals/:id",
  authenticate,
  allowRoles("MANAGER"),
  wrap(async (req: AuthRequest, res) => {
    const b = z
      .object({
        decision: z.enum(["APPROVED", "REJECTED"]),
        reason: z.string().optional(),
      })
      .parse(req.body);
    const r = await ServiceRequest.findById(req.params.id);
    if (!r) return res.status(404).json({ message: "Request not found" });
    if (req.user!.role === "MANAGER" && r.manager?.toString() !== req.user!.id)
      return res
        .status(403)
        .json({
          message: "You can only decide requests from your direct reports",
        });
    if (r.status !== "PENDING_APPROVAL")
      return res
        .status(409)
        .json({ message: "This request has already been decided" });
    if (b.decision === "REJECTED" && !b.reason?.trim())
      return res
        .status(400)
        .json({ message: "A rejection reason is required" });
    r.status = b.decision === "APPROVED" ? "APPROVED" : "REJECTED";
    r.decidedAt = new Date();
    r.decisionReason = b.reason || "";
    await r.save();
    await notify(
      r.requester.toString(),
      `Request ${b.decision.toLowerCase()}`,
      `${r.requestNumber}: ${b.decision === "APPROVED" ? "Your request was approved." : `Rejected: ${b.reason}`}`,
      "info",
      "/requests",
    );
    if (b.decision === "APPROVED" && r.kind === "ASSET")
      await notify(
        (await User.findOne({ role: "IT_SUPPORT" }))?.id || req.user!.id,
        "Approved asset request",
        `${r.requestNumber} is ready for fulfillment.`,
        "success",
        "/assets",
      );
    await audit(req.user!.id, b.decision, "REQUEST", r.id, b.reason || "");
    res.json({ request: r });
  }),
);
router.patch(
  "/access-requests/:id/provision",
  authenticate,
  allowRoles("ADMIN", "IT_SUPPORT"),
  wrap(async (req: AuthRequest, res) => {
    const r = await ServiceRequest.findOne({
      _id: req.params.id,
      kind: "ACCESS",
      status: "APPROVED",
    });
    if (!r)
      return res
        .status(404)
        .json({ message: "Approved access request not found" });
    r.status = "COMPLETED";
    r.fulfilledBy = req.user!.id;
    r.fulfilledAt = new Date();
    await r.save();
    await notify(
      r.requester.toString(),
      "Access provisioned",
      `${r.item} ${r.accessLevel} access has been recorded as provisioned.`,
      "success",
      "/requests",
    );
    res.json({ request: r });
  }),
);
router.get(
  "/notifications",
  authenticate,
  wrap(async (req: AuthRequest, res) =>
    res.json({
      notifications: await Notification.find({ user: req.user!.id })
        .sort({ createdAt: -1 })
        .limit(50),
    }),
  ),
);
router.patch(
  "/notifications/:id/read",
  authenticate,
  wrap(async (req: AuthRequest, res) => {
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user!.id },
      { read: true },
      { new: true },
    );
    if (!n) return res.status(404).json({ message: "Notification not found" });
    res.json({ notification: n });
  }),
);
router.get(
  "/audit-logs",
  authenticate,
  allowRoles("ADMIN"),
  wrap(async (_req, res) =>
    res.json({
      logs: await AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(100)
        .populate("actor", "name email"),
    }),
  ),
);
export default router;

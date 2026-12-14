import mongoose from "mongoose";
import { Asset, Notification, ServiceRequest, Ticket, User } from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";

export async function getDashboard(req: AuthRequest, res: Response) {
  const role = req.user!.role;
  const id = req.user!.id;
  let scope: Record<string, unknown> = {};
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
    activity.map((x: { _id: string; tickets: number }) =>
      [x._id, Number(x.tickets)] as [string, number],
    ),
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
        (a: Record<string, number>, x: { _id: string; count: number }) => ({
          ...a,
          [x._id]: x.count,
        }),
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
}

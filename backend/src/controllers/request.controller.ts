import { z } from "zod";
import { Application, Asset, ServiceRequest, User } from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";
import { makeNumber, notify } from "../utils/helpers.js";

export async function listAssetRequests(req: AuthRequest, res: Response) {
  const filter: Record<string, unknown> = {};
  if (req.user!.role === "EMPLOYEE") filter.requester = req.user!.id;
  if (req.user!.role === "MANAGER") filter.manager = req.user!.id;
  const requests = await ServiceRequest.find(filter)
    .sort({ createdAt: -1 })
    .populate("requester", "name email department")
    .populate("manager", "name")
    .populate("asset", "assetTag name");
  res.json({ requests });
}

export async function createAssetRequest(req: AuthRequest, res: Response) {
  const b = z
    .object({ item: z.string().min(2), justification: z.string().min(10) })
    .parse(req.body);
  const user = await User.findById(req.user!.id);
  if (!user?.reportingManager)
    return res
      .status(400)
      .json({ message: "Your account has no reporting manager. Contact Admin." });
  const request = await ServiceRequest.create({
    requestNumber: makeNumber("REQ"),
    requester: user._id,
    manager: user.reportingManager,
    kind: "ASSET",
    item: b.item,
    justification: b.justification,
  });
  await notify(
    user.reportingManager.toString(),
    "Approval required",
    `${user.name} requested ${b.item}.`,
    "warning",
    "/approvals",
  );
  res.status(201).json({ request });
}

export async function createAccessRequest(req: AuthRequest, res: Response) {
  const b = z
    .object({
      applicationId: z.string(),
      accessLevel: z.string().optional(),
      justification: z.string().min(10),
    })
    .parse(req.body);
  const [user, app] = await Promise.all([
    User.findById(req.user!.id),
    Application.findById(b.applicationId),
  ]);
  if (!user?.reportingManager)
    return res
      .status(400)
      .json({ message: "Your account has no reporting manager. Contact Admin." });
  if (!app)
    return res.status(400).json({ message: "Invalid application" });
  if (b.accessLevel && !app.accessLevels.includes(b.accessLevel))
    return res
      .status(400)
      .json({ message: "Invalid application or access level" });
  const request = await ServiceRequest.create({
    requestNumber: makeNumber("REQ"),
    requester: user._id,
    manager: user.reportingManager,
    kind: "ACCESS",
    item: app.name,
    accessLevel: b.accessLevel || undefined,
    justification: b.justification,
  });
  await notify(
    user.reportingManager.toString(),
    "Approval required",
    b.accessLevel
      ? `${user.name} requested ${b.accessLevel} access to ${app.name}.`
      : `${user.name} requested access to ${app.name}.`,
    "warning",
    "/approvals",
  );
  res.status(201).json({ request });
}

export async function listFulfillment(_req: unknown, res: Response) {
  const requests = await ServiceRequest.find({ status: "APPROVED" })
    .sort({ createdAt: 1 })
    .populate("requester", "name email department");
  const assets = await Asset.find({ status: "AVAILABLE" }).select(
    "assetTag name category",
  );
  res.json({ requests, assets });
}

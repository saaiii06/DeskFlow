import { z } from "zod";
import mongoose from "mongoose";
import { ServiceRequest, User } from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";
import { audit, notify } from "../utils/helpers.js";

export async function listApprovals(req: AuthRequest, res: Response) {
  const filter: Record<string, unknown> = { manager: req.user!.id };
  const requests = await ServiceRequest.find(filter)
    .sort({ createdAt: -1 })
    .populate("requester", "name email department")
    .populate("manager", "name");
  res.json({ requests });
}

export async function decideApproval(req: AuthRequest, res: Response) {
  const b = z
    .object({
      decision: z.enum(["APPROVED", "REJECTED"]),
      reason: z.string().optional(),
    })
    .parse(req.body);
  const request = await ServiceRequest.findById(req.params.id);
  if (!request) return res.status(404).json({ message: "Request not found" });
  if (request.manager?.toString() !== req.user!.id)
    return res
      .status(403)
      .json({ message: "You can only decide requests from your direct reports" });
  if (request.status !== "PENDING_APPROVAL")
    return res
      .status(409)
      .json({ message: "This request has already been decided" });
  if (b.decision === "REJECTED" && !b.reason?.trim())
    return res.status(400).json({ message: "A rejection reason is required" });
  request.status = b.decision === "APPROVED" ? "APPROVED" : "REJECTED";
  request.decidedAt = new Date();
  request.decisionReason = b.reason || "";
  await request.save();
  await notify(
    request.requester.toString(),
    `Request ${b.decision.toLowerCase()}`,
    `${request.requestNumber}: ${b.decision === "APPROVED" ? "Your request was approved." : `Rejected: ${b.reason}`}`,
    "info",
    "/requests",
  );
  if (b.decision === "APPROVED" && request.kind === "ASSET") {
    const supportUser = await User.findOne({ role: "IT_SUPPORT" });
    await notify(
      supportUser?.id || req.user!.id,
      "Approved asset request",
      `${request.requestNumber} is ready for fulfillment.`,
      "success",
      "/assets",
    );
  }
  await audit(req.user!.id, b.decision, "REQUEST", request.id, b.reason || "");
  res.json({ request });
}

export async function provisionAccess(req: AuthRequest, res: Response) {
  const request = await ServiceRequest.findOne({
    _id: req.params.id,
    kind: "ACCESS",
    status: "APPROVED",
  });
  if (!request)
    return res
      .status(404)
      .json({ message: "Approved access request not found" });
  request.status = "COMPLETED";
  request.fulfilledBy = new mongoose.Types.ObjectId(req.user!.id);
  request.fulfilledAt = new Date();
  await request.save();
  await notify(
    request.requester.toString(),
    "Access provisioned",
    `${request.item} ${request.accessLevel} access has been recorded as provisioned.`,
    "success",
    "/requests",
  );
  res.json({ request });
}

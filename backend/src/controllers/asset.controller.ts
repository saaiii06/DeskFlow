import { z } from "zod";
import mongoose from "mongoose";
import { Asset, ServiceRequest } from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";
import { makeNumber, notify } from "../utils/helpers.js";

export async function listAssets(req: AuthRequest, res: Response) {
  const filter: Record<string, unknown> = {};
  if (req.user!.role === "EMPLOYEE") filter.assignedTo = req.user!.id;
  const assets = await Asset.find(filter)
    .populate("assignedTo", "name email")
    .sort({ createdAt: -1 });
  res.json({ assets });
}

export async function createAsset(req: AuthRequest, res: Response) {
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
  const asset = await Asset.create({
    ...b,
    assetTag: makeNumber("AST"),
    warrantyExpiry: b.warrantyExpiry ? new Date(b.warrantyExpiry) : undefined,
  });
  res.status(201).json({ asset });
}

export async function allocateAsset(req: AuthRequest, res: Response) {
  const b = z.object({ assetId: z.string() }).parse(req.body);
  const request = await ServiceRequest.findById(req.params.id);
  if (!request || request.kind !== "ASSET" || request.status !== "APPROVED")
    return res
      .status(400)
      .json({ message: "Request must be approved before allocation" });
  const asset = await Asset.findOneAndUpdate(
    { _id: b.assetId, status: "AVAILABLE" },
    { $set: { status: "ALLOCATED", assignedTo: request.requester } },
    { new: true },
  );
  if (!asset)
    return res.status(409).json({ message: "Asset is no longer available" });
  request.asset = asset._id;
  request.status = "COMPLETED";
  request.fulfilledBy = new mongoose.Types.ObjectId(req.user!.id);
  request.fulfilledAt = new Date();
  await request.save();
  await notify(
    request.requester.toString(),
    "Asset allocated",
    `${asset.name} (${asset.assetTag}) has been allocated.`,
    "success",
    "/assets",
  );
  res.json({ request, asset });
}

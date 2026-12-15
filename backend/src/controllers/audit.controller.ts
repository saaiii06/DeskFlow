import { AuditLog } from "../models/index.js";
import type { Response } from "express";

export async function listAuditLogs(_req: unknown, res: Response) {
  res.json({
    logs: await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("actor", "name email"),
  });
}

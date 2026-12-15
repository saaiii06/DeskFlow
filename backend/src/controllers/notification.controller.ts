import { Notification } from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";

export async function listNotifications(req: AuthRequest, res: Response) {
  res.json({
    notifications: await Notification.find({ user: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(50),
  });
}

export async function markNotificationRead(req: AuthRequest, res: Response) {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user!.id },
    { read: true },
    { new: true },
  );
  if (!notification)
    return res.status(404).json({ message: "Notification not found" });
  res.json({ notification });
}

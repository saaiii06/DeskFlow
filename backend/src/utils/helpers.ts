import { Notification, AuditLog } from "../models/index.js";
import type { NextFunction, Response } from "express";
import type { AuthRequest } from "../middleware/auth.js";

export const safeUser = (u: {
  id?: string;
  _id?: { toString(): string };
  name: string;
  email: string;
  role: string;
  department: string;
  designation: string;
  employeeId?: string | null;
  reportingManager?: unknown;
  isActive: boolean;
  mustChangePassword?: boolean;
  createdAt?: Date;
}) => ({
  id: u.id ?? u._id?.toString(),
  name: u.name,
  email: u.email,
  role: u.role,
  department: u.department,
  designation: u.designation,
  employeeId: u.employeeId,
  reportingManager: u.reportingManager,
  isActive: u.isActive,
  mustChangePassword: u.mustChangePassword === true,
  createdAt: u.createdAt,
});

export const wrap =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: AuthRequest, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req, res)).catch(next);
export const makeNumber = (prefix: string) =>
  `${prefix}-${Date.now().toString().slice(-7)}-${Math.floor(Math.random() * 90 + 10)}`;
export async function notify(
  user: string,
  title: string,
  message: string,
  type = "info",
  link = "",
) {
  await Notification.create({ user, title, message, type, link });
}
export async function audit(
  actor: string,
  action: string,
  entity: string,
  entityId: string,
  detail: string,
) {
  await AuditLog.create({ actor, action, entity, entityId, detail });
}

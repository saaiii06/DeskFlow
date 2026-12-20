import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { User } from "../models/index.js";
export interface AuthRequest extends Request {
  user?: {
    id: string;
    role: string;
    name: string;
    reportingManager?: string | null;
    mustChangePassword?: boolean;
  };
}
export async function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const token = req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice(7)
      : null;
    if (!token)
      return res.status(401).json({ message: "Authentication required" });
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as {
      id: string;
    };
    const user = await User.findById(payload.id).select(
      "name role isActive reportingManager mustChangePassword",
    );
    if (!user || !user.isActive)
      return res.status(401).json({ message: "Account unavailable" });
    req.user = {
      id: user.id,
      role: user.role,
      name: user.name,
      reportingManager: user.reportingManager?.toString() ?? null,
      mustChangePassword: user.mustChangePassword === true,
    };
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired session" });
  }
}
export const allowRoles =
  (...roles: string[]) =>
  (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role))
      return res
        .status(403)
        .json({ message: "You do not have permission to perform this action" });
    next();
  };

export const requirePasswordChanged = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  if (req.user?.mustChangePassword === true)
    return res.status(403).json({
      code: "PASSWORD_CHANGE_REQUIRED",
      message: "Password change required",
    });
  next();
};

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User } from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";
import { audit, safeUser } from "../utils/helpers.js";

export async function login(req: AuthRequest, res: Response) {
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
    expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as jwt.SignOptions["expiresIn"],
  });
  return res.json({ token, user: safeUser(user) });
}

export async function me(req: AuthRequest, res: Response) {
  const u = await User.findById(req.user!.id).populate(
    "reportingManager",
    "name email",
  );
  res.json({ user: safeUser(u!) });
}

export async function changePassword(req: AuthRequest, res: Response) {
  const body = z
    .object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8),
      confirmPassword: z.string().min(8),
    })
    .parse(req.body);
  if (body.newPassword !== body.confirmPassword)
    return res.status(400).json({ message: "New password confirmation does not match" });

  const user = await User.findById(req.user!.id).select("+password");
  if (!user)
    return res.status(404).json({ message: "User not found" });
  if (!(await bcrypt.compare(body.currentPassword, user.password)))
    return res.status(400).json({ message: "Current password is incorrect" });
  if (await bcrypt.compare(body.newPassword, user.password))
    return res.status(400).json({ message: "New password must be different from the current password" });

  user.password = await bcrypt.hash(body.newPassword, 12);
  user.mustChangePassword = false;
  await user.save();
  await audit(req.user!.id, "CHANGE_PASSWORD", "USER", user.id, "Changed password");

  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET!, {
    expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as jwt.SignOptions["expiresIn"],
  });
  res.json({ token, user: safeUser(user), message: "Password changed successfully" });
}

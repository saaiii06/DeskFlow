import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User } from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";
import { safeUser } from "../utils/helpers.js";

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

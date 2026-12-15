import { Application } from "../models/index.js";
import type { Response } from "express";

export async function listApplications(_req: unknown, res: Response) {
  res.json({
    applications: await Application.find({ active: true }).sort({ name: 1 }),
  });
}

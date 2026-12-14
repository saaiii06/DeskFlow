import type { Request, Response, NextFunction } from "express";
export function notFound(_req: Request, res: Response) {
  res.status(404).json({ message: "Route not found" });
}
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  console.error(err);
  const e = err as { status?: number; message?: string; name?: string };
  if (e.name === "ValidationError")
    return res.status(400).json({ message: e.message });
  if (e.name === "CastError")
    return res.status(400).json({ message: "Invalid resource identifier" });
  if (e.name === "MongoServerError" && (e as any).code === 11000) {
    const key = Object.keys((e as any).keyPattern || {})[0];
    const label =
      key === "email"
        ? "work email"
        : key === "employeeId"
          ? "employee ID"
          : key || "value";
    return res
      .status(409)
      .json({ message: `A record with this ${label} already exists.` });
  }
  res
    .status(e.status ?? 500)
    .json({
      message:
        e.status && e.message
          ? e.message
          : "Something went wrong. Please try again.",
    });
}

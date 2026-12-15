import { Application, Asset, Ticket, User } from "../models/index.js";
import type { AuthRequest } from "../middleware/auth.js";
import type { Response } from "express";

interface SearchResult {
  type: "Ticket" | "Person" | "Application" | "Asset";
  label: string;
  detail: string;
  path: string;
}

export async function globalSearch(req: AuthRequest, res: Response) {
  const q = String(req.query.q || "").trim();
  if (q.length < 2) return res.json({ results: [] });
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const role = req.user!.role;
  const results: SearchResult[] = [];
  const ticketFilter: Record<string, unknown> = {
    $or: [{ title: rx }, { ticketNumber: rx }],
  };
  if (role === "EMPLOYEE") ticketFilter.requester = req.user!.id;
  else if (role === "MANAGER") {
    const ids = await User.find({ reportingManager: req.user!.id }).distinct("_id");
    ticketFilter.requester = { $in: ids };
  }
  const tickets = await Ticket.find(ticketFilter)
    .select("title ticketNumber status")
    .limit(5);
  tickets.forEach((ticket) =>
    results.push({
      type: "Ticket",
      label: ticket.title,
      detail: `${ticket.ticketNumber} · ${ticket.status.replace("_", " ")}`,
      path: `/tickets?search=${encodeURIComponent(q)}`,
    }),
  );
  if (role === "ADMIN" || role === "MANAGER") {
    const userFilter: Record<string, unknown> = {
      $or: [{ name: rx }, { email: rx }, { department: rx }],
    };
    if (role === "MANAGER") userFilter.reportingManager = req.user!.id;
    const people = await User.find(userFilter)
      .select("name email role")
      .limit(4);
    people.forEach((person) =>
      results.push({
        type: "Person",
        label: person.name,
        detail: `${person.email} · ${person.role.replace("_", " ")}`,
        path: `/people?search=${encodeURIComponent(q)}`,
      }),
    );
  }
  const apps = ["ADMIN", "EMPLOYEE", "IT_SUPPORT"].includes(role)
    ? await Application.find({
        active: true,
        $or: [{ name: rx }, { category: rx }, { description: rx }],
      })
        .select("name category")
        .limit(4)
    : [];
  const assetsFound = ["ADMIN", "EMPLOYEE", "IT_SUPPORT"].includes(role)
    ? await Asset.find(
        role === "EMPLOYEE"
          ? {
              assignedTo: req.user!.id,
              $or: [{ name: rx }, { assetTag: rx }, { category: rx }],
            }
          : { $or: [{ name: rx }, { assetTag: rx }, { category: rx }] },
      )
        .select("name assetTag category")
        .limit(4)
    : [];
  apps.forEach((app) =>
    results.push({
      type: "Application",
      label: app.name,
      detail: app.category || "Application catalog",
      path: `/applications?search=${encodeURIComponent(q)}`,
    }),
  );
  assetsFound.forEach((asset) =>
    results.push({
      type: "Asset",
      label: asset.name,
      detail: `${asset.assetTag} · ${asset.category}`,
      path: `/assets?search=${encodeURIComponent(q)}`,
    }),
  );
  res.json({ results: results.slice(0, 12) });
}

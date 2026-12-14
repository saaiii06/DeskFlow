import mongoose, { Schema, type InferSchemaType } from "mongoose";
const opts = { timestamps: true };
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["ADMIN", "MANAGER", "EMPLOYEE", "IT_SUPPORT"],
      required: true,
    },
    department: { type: String, default: "Engineering" },
    designation: { type: String, default: "Team Member" },
    employeeId: { type: String, unique: true, sparse: true },
    reportingManager: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isActive: { type: Boolean, default: true },
    specialization: { type: [String], default: [] },
    maxActiveTickets: { type: Number, default: 8 },
    available: { type: Boolean, default: true },
  },
  opts,
);
const ticketSchema = new Schema(
  {
    ticketNumber: { type: String, unique: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      enum: ["Hardware", "Software", "Network", "Access", "Other"],
      required: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Medium",
    },
    status: {
      type: String,
      enum: [
        "OPEN",
        "ASSIGNED",
        "IN_PROGRESS",
        "RESOLVED",
        "CLOSED",
        "REOPENED",
      ],
      default: "OPEN",
    },
    requester: { type: Schema.Types.ObjectId, ref: "User", required: true },
    assignee: { type: Schema.Types.ObjectId, ref: "User", default: null },
    resolution: { type: String, default: "" },
    comments: [
      {
        author: { type: Schema.Types.ObjectId, ref: "User" },
        body: String,
        internal: { type: Boolean, default: false },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    history: [
      {
        action: String,
        detail: String,
        actor: { type: Schema.Types.ObjectId, ref: "User" },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    dueAt: Date,
  },
  opts,
);
const assetSchema = new Schema(
  {
    assetTag: { type: String, unique: true },
    name: { type: String, required: true },
    category: { type: String, required: true },
    brand: String,
    model: String,
    serialNumber: String,
    status: {
      type: String,
      enum: ["AVAILABLE", "ALLOCATED", "MAINTENANCE", "RETIRED"],
      default: "AVAILABLE",
    },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", default: null },
    purchaseDate: Date,
    warrantyExpiry: Date,
  },
  opts,
);
const requestSchema = new Schema(
  {
    requestNumber: { type: String, unique: true },
    requester: { type: Schema.Types.ObjectId, ref: "User", required: true },
    kind: { type: String, enum: ["ASSET", "ACCESS"], required: true },
    item: String,
    accessLevel: String,
    justification: { type: String, required: true },
    status: {
      type: String,
      enum: [
        "PENDING_APPROVAL",
        "REJECTED",
        "APPROVED",
        "FULFILLMENT",
        "COMPLETED",
        "CANCELLED",
      ],
      default: "PENDING_APPROVAL",
    },
    manager: { type: Schema.Types.ObjectId, ref: "User" },
    decidedAt: Date,
    decisionReason: String,
    fulfilledBy: { type: Schema.Types.ObjectId, ref: "User" },
    asset: { type: Schema.Types.ObjectId, ref: "Asset" },
    fulfilledAt: Date,
  },
  opts,
);
const appSchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    description: String,
    category: String,
    accessLevels: [String],
    icon: String,
    active: { type: Boolean, default: true },
  },
  opts,
);
const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: String,
    message: String,
    type: { type: String, default: "info" },
    read: { type: Boolean, default: false },
    link: String,
  },
  opts,
);
const auditSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User" },
    action: String,
    entity: String,
    entityId: String,
    detail: String,
  },
  opts,
);
export const User = mongoose.models.User || mongoose.model("User", userSchema);
export const Ticket =
  mongoose.models.Ticket || mongoose.model("Ticket", ticketSchema);
export const Asset =
  mongoose.models.Asset || mongoose.model("Asset", assetSchema);
export const ServiceRequest =
  mongoose.models.ServiceRequest ||
  mongoose.model("ServiceRequest", requestSchema);
export const Application =
  mongoose.models.Application || mongoose.model("Application", appSchema);
export const Notification =
  mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);
export const AuditLog =
  mongoose.models.AuditLog || mongoose.model("AuditLog", auditSchema);
export type UserRole = "ADMIN" | "MANAGER" | "EMPLOYEE" | "IT_SUPPORT";

import { Notification, AuditLog } from "../models/index.js";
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

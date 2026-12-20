export type Role = "ADMIN" | "MANAGER" | "EMPLOYEE" | "IT_SUPPORT";
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
  designation: string;
  employeeId?: string;
  reportingManager?: string | null;
  isActive: boolean;
  mustChangePassword?: boolean;
}
export interface Ticket {
  id: string;
  _id?: string;
  ticketNumber: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  requester: any;
  assignee: any;
  createdAt: string;
  dueAt?: string;
  comments?: any[];
  history?: any[];
}
export interface ServiceRequest {
  id: string;
  _id?: string;
  requestNumber: string;
  kind: "ASSET" | "ACCESS";
  item: string;
  accessLevel?: string;
  justification: string;
  status: string;
  requester: any;
  manager: any;
  createdAt: string;
  decisionReason?: string;
}

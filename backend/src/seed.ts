import "dotenv/config";
import bcrypt from "bcryptjs";
import { connectDatabase } from "./config/db.js";
import {
  User,
  Ticket,
  Asset,
  ServiceRequest,
  Application,
  Notification,
} from "./models/index.js";

/**
 * Safe, repeatable development seed. Existing user-created data is never deleted.
 * Demo records are inserted only when their stable email/number/tag is missing.
 */
async function seed() {
  if (!process.env.MONGODB_URI)
    throw new Error("Set MONGODB_URI in backend/.env");
  await connectDatabase(process.env.MONGODB_URI);
  const password = await bcrypt.hash("Deskflow@123", 12);
  const userDefaults = [
    {
      name: "Alex Morgan",
      email: "admin@deskflow.demo",
      role: "ADMIN",
      department: "IT Operations",
      designation: "Platform Administrator",
      employeeId: "ADM001",
    },
    {
      name: "Rahul Sharma",
      email: "manager@deskflow.demo",
      role: "MANAGER",
      department: "Engineering",
      designation: "Engineering Manager",
      employeeId: "MGR001",
    },
    {
      name: "Sai Sree",
      email: "employee@deskflow.demo",
      role: "EMPLOYEE",
      department: "Engineering",
      designation: "Software Developer",
      employeeId: "EMP001",
    },
    {
      name: "Priya Nair",
      email: "support@deskflow.demo",
      role: "IT_SUPPORT",
      department: "IT Support",
      designation: "IT Support Specialist",
      employeeId: "ITS001",
      specialization: ["Hardware", "Network", "Software", "Access"],
      maxActiveTickets: 8,
    },
  ];
  const users: Record<string, any> = {};
  for (const u of userDefaults) {
    users[u.email] = await User.findOneAndUpdate(
      { email: u.email },
      {
        $setOnInsert: {
          ...u,
          password,
          isActive: true,
          mustChangePassword: false,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }
  const admin = users["admin@deskflow.demo"];
  const manager = users["manager@deskflow.demo"];
  const employee = users["employee@deskflow.demo"];
  const support = users["support@deskflow.demo"];
  if (!employee.reportingManager) {
    employee.reportingManager = manager._id;
    await employee.save();
  }

  const apps = [
    {
      name: "GitHub Enterprise",
      description: "Source control, code review and team collaboration.",
      category: "Development",
      accessLevels: ["Read", "Developer", "Admin"],
      icon: "github",
    },
    {
      name: "GitLab",
      description: "Git repositories, CI/CD pipelines and DevSecOps.",
      category: "Development",
      accessLevels: ["Reporter", "Developer", "Maintainer"],
      icon: "gitlab",
    },
    {
      name: "Jira",
      description: "Project planning, issue tracking and delivery management.",
      category: "Productivity",
      accessLevels: ["User", "Project Admin"],
      icon: "layers",
    },
    {
      name: "Confluence",
      description: "Team knowledge base and internal documentation.",
      category: "Productivity",
      accessLevels: ["Viewer", "Editor", "Space Admin"],
      icon: "book",
    },
    {
      name: "Slack",
      description: "Team messaging and cross-functional collaboration.",
      category: "Communication",
      accessLevels: ["Member", "Workspace Admin"],
      icon: "slack",
    },
    {
      name: "Microsoft 365",
      description: "Outlook, Word, Excel, PowerPoint and OneDrive.",
      category: "Productivity",
      accessLevels: ["Standard", "Power User"],
      icon: "microsoft",
    },
    {
      name: "Microsoft Teams",
      description: "Meetings, chat and team collaboration.",
      category: "Communication",
      accessLevels: ["Member", "Team Owner"],
      icon: "teams",
    },
    {
      name: "Figma",
      description: "Collaborative interface design and prototyping.",
      category: "Design",
      accessLevels: ["Viewer", "Editor", "Admin"],
      icon: "figma",
    },
    {
      name: "Visual Studio Code",
      description: "Code editor and development extensions.",
      category: "Development",
      accessLevels: ["Standard", "Extension Publisher"],
      icon: "code",
    },
    {
      name: "Postman",
      description: "API development, testing and collaboration.",
      category: "Development",
      accessLevels: ["Viewer", "Developer", "Admin"],
      icon: "postman",
    },
    {
      name: "AWS Console",
      description: "Cloud infrastructure and service management.",
      category: "Cloud",
      accessLevels: ["Read-only", "Developer", "Administrator"],
      icon: "cloud",
    },
    {
      name: "Microsoft Azure",
      description: "Cloud resources, subscriptions and deployments.",
      category: "Cloud",
      accessLevels: ["Reader", "Contributor", "Owner"],
      icon: "azure",
    },
    {
      name: "Docker Hub",
      description: "Container image repositories and team access.",
      category: "Development",
      accessLevels: ["Read", "Write", "Owner"],
      icon: "docker",
    },
    {
      name: "Jenkins",
      description: "Build automation and continuous integration.",
      category: "Development",
      accessLevels: ["Viewer", "Developer", "Admin"],
      icon: "jenkins",
    },
    {
      name: "Notion",
      description: "Shared notes, project docs and team knowledge.",
      category: "Productivity",
      accessLevels: ["Guest", "Member", "Workspace Owner"],
      icon: "notion",
    },
    {
      name: "Zoom",
      description: "Video meetings, webinars and collaboration.",
      category: "Communication",
      accessLevels: ["Basic", "Licensed", "Admin"],
      icon: "zoom",
    },
  ];
  for (const app of apps)
    await Application.updateOne(
      { name: app.name },
      { $setOnInsert: { ...app, active: true } },
      { upsert: true },
    );

  const assetDefaults = [
    {
      assetTag: "AST-1001",
      name: "Dell Latitude 5440",
      category: "Laptop",
      brand: "Dell",
      model: "Latitude 5440",
      serialNumber: "DL-5440-001",
    },
    {
      assetTag: "AST-1002",
      name: "HP EliteBook 840",
      category: "Laptop",
      brand: "HP",
      model: "840 G10",
      serialNumber: "HP-840-002",
    },
    {
      assetTag: "AST-1009",
      name: "Logitech MX Master 3S",
      category: "Mouse",
      brand: "Logitech",
      model: "MX Master 3S",
      serialNumber: "LG-MX3S-003",
    },
    {
      assetTag: "AST-1004",
      name: "Logitech Zone Vibe Headset",
      category: "Headset",
      brand: "Logitech",
      model: "Zone Vibe",
      serialNumber: "LG-ZV-004",
    },
    {
      assetTag: "AST-1005",
      name: "Dell UltraSharp 24 Monitor",
      category: "Monitor",
      brand: "Dell",
      model: "U2422H",
      serialNumber: "DL-U24-005",
    },
    {
      assetTag: "AST-1006",
      name: "Dell USB-C Dock",
      category: "Docking Station",
      brand: "Dell",
      serialNumber: "DL-DOCK-006",
    },
    {
      assetTag: "AST-1007",
      name: "Logitech Brio Webcam",
      category: "Webcam",
      brand: "Logitech",
      model: "Brio 4K",
      serialNumber: "LG-BRIO-007",
    },
    {
      assetTag: "AST-1008",
      name: "Dell KB216 Keyboard",
      category: "Keyboard",
      brand: "Dell",
      model: "KB216",
      serialNumber: "DL-KB-008",
    },
  ];
  for (const asset of assetDefaults)
    await Asset.updateOne(
      { assetTag: asset.assetTag },
      { $setOnInsert: { ...asset, status: "AVAILABLE" } },
      { upsert: true },
    );

  await Ticket.updateOne(
    { ticketNumber: "DF-1048201" },
    {
      $setOnInsert: {
        ticketNumber: "DF-1048201",
        title: "Unable to connect to office Wi-Fi",
        description:
          "Laptop disconnects from the corporate network every few minutes.",
        category: "Network",
        priority: "High",
        status: "IN_PROGRESS",
        requester: employee._id,
        assignee: support._id,
        dueAt: new Date(Date.now() + 5 * 3600000),
        history: [
          { action: "CREATED", detail: "Ticket submitted" },
          { action: "ASSIGNED", detail: "Assigned to Priya Nair" },
        ],
      },
    },
    { upsert: true },
  );
  await Ticket.updateOne(
    { ticketNumber: "DF-1048202" },
    {
      $setOnInsert: {
        ticketNumber: "DF-1048202",
        title: "Request for software installation",
        description:
          "Need the latest approved version of VS Code for project work.",
        category: "Software",
        priority: "Medium",
        status: "ASSIGNED",
        requester: employee._id,
        assignee: support._id,
        dueAt: new Date(Date.now() + 20 * 3600000),
      },
    },
    { upsert: true },
  );
  await ServiceRequest.updateOne(
    { requestNumber: "REQ-1048201" },
    {
      $setOnInsert: {
        requestNumber: "REQ-1048201",
        requester: employee._id,
        manager: manager._id,
        kind: "ASSET",
        item: "Laptop",
        justification:
          "My current device is no longer suitable for development workloads.",
        status: "PENDING_APPROVAL",
      },
    },
    { upsert: true },
  );
  await ServiceRequest.updateOne(
    { requestNumber: "REQ-1048202" },
    {
      $setOnInsert: {
        requestNumber: "REQ-1048202",
        requester: employee._id,
        manager: manager._id,
        kind: "ACCESS",
        item: "GitHub Enterprise",
        accessLevel: "Developer",
        justification: "Required to contribute to the team repository.",
        status: "PENDING_APPROVAL",
      },
    },
    { upsert: true },
  );
  await Notification.updateOne(
    { user: employee._id, title: "Welcome to DeskFlow" },
    {
      $setOnInsert: {
        user: employee._id,
        title: "Welcome to DeskFlow",
        message:
          "Your workspace is ready. You can raise tickets and service requests here.",
        type: "success",
      },
    },
    { upsert: true },
  );
  await Notification.updateOne(
    { user: manager._id, title: "2 approvals need your attention" },
    {
      $setOnInsert: {
        user: manager._id,
        title: "2 approvals need your attention",
        message: "Review the pending asset and access requests from your team.",
        type: "warning",
      },
    },
    { upsert: true },
  );
  await Notification.updateOne(
    { user: support._id, title: "New ticket assigned" },
    {
      $setOnInsert: {
        user: support._id,
        title: "New ticket assigned",
        message: "A demo ticket is assigned to your queue.",
        type: "info",
      },
    },
    { upsert: true },
  );
  console.log(
    "Seed complete. Existing records were preserved. Demo password: Deskflow@123",
  );
  process.exit(0);
}
seed().catch((error) => {
  console.error(error);
  process.exit(1);
});

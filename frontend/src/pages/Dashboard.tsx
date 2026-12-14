import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { PageHeader, Loading, Status, Empty } from "../components/Shared";
import {
  ArrowUpRight,
  ArrowRight,
  Clock3,
  Ticket,
  Users,
  Boxes,
  CheckCircle2,
  Plus,
  Activity,
  ShieldCheck,
  Zap,
  ClipboardList,
  AppWindow,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";

export default function Dashboard() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get("/dashboard").then((r) => r.data),
  });
  if (isLoading) return <Loading />;
  const stats = data?.stats || {};
  const tickets = data?.recentTickets || [];
  const requests = data?.recentRequests || [];
  const role = user?.role;
  const greeting =
    role === "ADMIN"
      ? "A clear view of service operations across your organization."
      : role === "MANAGER"
        ? "Review your team’s requests and keep track of their progress."
        : role === "IT_SUPPORT"
          ? "Your assigned workload and service queue at a glance."
          : "Your personal workspace and service requests at a glance.";
  const cards: any[] =
    role === "ADMIN"
      ? [
          [
            "Active employees",
            stats.employees || 0,
            "Across your organization",
            Users,
          ],
          [
            "Open tickets",
            Object.entries(stats.tickets || {})
              .filter(([k]) => !["CLOSED", "RESOLVED"].includes(k))
              .reduce((a: number, [, v]: any) => a + Number(v), 0),
            "Needs attention",
            Ticket,
          ],
          [
            "Available assets",
            stats.availableAssets || 0,
            "Ready to allocate",
            Boxes,
          ],
          [
            "Pending approvals",
            stats.pendingApprovals || 0,
            "Awaiting manager decisions",
            CheckCircle2,
          ],
        ]
      : role === "MANAGER"
        ? [
            [
              "Team tickets",
              Object.values(stats.tickets || {}).reduce(
                (a: number, b: any) => a + Number(b),
                0,
              ),
              "From your direct reports",
              Ticket,
            ],
            [
              "Pending approvals",
              stats.pendingApprovals || 0,
              "Needs your review",
              CheckCircle2,
            ],
            ["Team requests", requests.length, "Across your team", Activity],
            ["Team members", stats.teamMembers || 0, "Direct reports", Users],
          ]
        : role === "IT_SUPPORT"
          ? [
              [
                "Unassigned queue",
                stats.unassigned || 0,
                "Ready for assignment",
                Ticket,
              ],
              [
                "My active tickets",
                Object.entries(stats.tickets || {})
                  .filter(([k]) =>
                    ["ASSIGNED", "IN_PROGRESS", "REOPENED"].includes(k),
                  )
                  .reduce((a: number, [, v]: any) => a + Number(v), 0),
                "Assigned to you",
                Activity,
              ],
              [
                "Available assets",
                stats.availableAssets || 0,
                "Ready to allocate",
                Boxes,
              ],
              [
                "Unread alerts",
                stats.unreadNotifications || 0,
                "In your inbox",
                Zap,
              ],
            ]
          : [
              [
                "My open tickets",
                Object.entries(stats.tickets || {})
                  .filter(([k]) => !["CLOSED", "RESOLVED"].includes(k))
                  .reduce((a: number, [, v]: any) => a + Number(v), 0),
                "Track your issues",
                Ticket,
              ],
              [
                "Pending requests",
                requests.filter((r: any) =>
                  ["PENDING_APPROVAL", "APPROVED", "FULFILLMENT"].includes(
                    r.status,
                  ),
                ).length,
                "Waiting for action",
                Clock3,
              ],
              ["My assets", stats.myAssets || 0, "Assigned to you", Boxes],
              [
                "Notifications",
                stats.unreadNotifications || 0,
                "Unread updates",
                Zap,
              ],
            ];
  const action =
    role === "EMPLOYEE" ? (
      <Link to="/tickets" className="btn primary">
        <Plus size={17} /> Create ticket
      </Link>
    ) : role === "MANAGER" ? (
      <Link to="/approvals" className="btn primary">
        <CheckCircle2 size={17} /> Review approvals
      </Link>
    ) : role === "ADMIN" ? (
      <Link to="/people" className="btn primary">
        <Users size={17} /> Manage people
      </Link>
    ) : (
      <Link to="/tickets" className="btn primary">
        <ClipboardList size={17} /> Open ticket queue
      </Link>
    );
  const quickActions: any[] =
    role === "EMPLOYEE"
      ? [
          ["/tickets", "Raise a ticket", "Report an IT issue", Ticket],
          ["/requests", "My requests", "Track your submissions", ClipboardList],
          [
            "/applications",
            "Applications",
            "Browse available tools",
            AppWindow,
          ],
        ]
      : role === "MANAGER"
        ? [
            [
              "/approvals",
              "Review approvals",
              "Decide your team’s requests",
              CheckCircle2,
            ],
            ["/tickets", "Team tickets", "Track reported issues", Ticket],
            ["/people", "My team", "View direct reports", Users],
          ]
        : role === "IT_SUPPORT"
          ? [
              ["/tickets", "Ticket queue", "Review assigned work", Ticket],
              [
                "/assets",
                "Asset inventory",
                "Allocate company equipment",
                Boxes,
              ],
              [
                "/applications",
                "Application catalog",
                "Review managed tools",
                AppWindow,
              ],
            ]
          : [
              ["/people", "People", "Manage organization accounts", Users],
              ["/tickets", "All tickets", "Monitor service desk work", Ticket],
              ["/assets", "Asset inventory", "Manage company equipment", Boxes],
            ];
  const showActivity = role === "ADMIN" || role === "IT_SUPPORT";
  return (
    <>
      <PageHeader
        eyebrow={`${role?.replace("_", " ")} WORKSPACE`}
        title={`Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, ${user?.name?.split(" ")[0]}.`}
        description={greeting}
        action={action}
      />
      <div className="welcome-strip">
        <div className="welcome-strip-icon">
          <ShieldCheck size={20} />
        </div>
        <div>
          <strong>Your workspace is ready</strong>
          <span>DeskFlow services and account access are active.</span>
        </div>
        <span className="live-pill">
          <i /> LIVE
        </span>
      </div>
      <div className="stat-grid">
        {cards.map(([label, value, sub, Icon], i) => (
          <div className="stat-card" key={label}>
            <div className="stat-top">
              <span>{label}</span>
              <div className={`stat-icon tone-${i}`}>
                <Icon size={18} />
              </div>
            </div>
            <div className="stat-value">{value}</div>
            <div className="stat-sub">
              <span className="stat-neutral">{sub}</span>
            </div>
          </div>
        ))}
      </div>
      <div
        className={`dashboard-grid ${showActivity ? "" : "dashboard-grid-single"}`}
      >
        {showActivity && (
          <section className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <h3>Service desk activity</h3>
                <p>Tickets created over the last 7 days</p>
              </div>
              <span className="chart-legend">
                <i /> Tickets
              </span>
            </div>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data?.serviceDeskActivity || []}
                  margin={{ top: 12, right: 8, left: -22, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="ticketFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#4e6cf5"
                        stopOpacity={0.18}
                      />
                      <stop offset="95%" stopColor="#4e6cf5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 4"
                    vertical={false}
                    stroke="#edf0f5"
                  />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8992a5", fontSize: 11 }}
                    dy={10}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8992a5", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      border: "1px solid #edf0f5",
                      borderRadius: 12,
                      boxShadow: "0 8px 24px #17264a12",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tickets"
                    stroke="#526df5"
                    strokeWidth={2.5}
                    fill="url(#ticketFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}
        <section className="panel quick-panel">
          <div className="panel-heading">
            <div>
              <h3>Quick actions</h3>
              <p>Common tasks for your role</p>
            </div>
          </div>
          <div className="quick-list">
            {quickActions.map(([to, title, subtitle, Icon]) => (
              <Link to={to} key={to}>
                <span className="quick-icon blue">
                  <Icon size={18} />
                </span>
                <span>
                  <b>{title}</b>
                  <small>{subtitle}</small>
                </span>
                <ArrowUpRight size={17} />
              </Link>
            ))}
          </div>
        </section>
      </div>
      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <h3>
              {role === "MANAGER"
                ? "Team tickets"
                : role === "EMPLOYEE"
                  ? "My recent tickets"
                  : "Recent tickets"}
            </h3>
            <p>
              {role === "MANAGER"
                ? "Status of tickets raised by your direct reports"
                : "Latest service desk activity"}
            </p>
          </div>
          <Link to="/tickets" className="text-link">
            View all <ArrowRight size={15} />
          </Link>
        </div>
        {tickets.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Subject</th>
                  <th>Requester</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned to</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t: any) => (
                  <tr key={t._id}>
                    <td className="ticket-id">{t.ticketNumber}</td>
                    <td className="subject-cell">{t.title}</td>
                    <td>{t.requester?.name || "—"}</td>
                    <td>
                      <span
                        className={`priority priority-${t.priority?.toLowerCase()}`}
                      >
                        {t.priority}
                      </span>
                    </td>
                    <td>
                      <Status value={t.status} />
                    </td>
                    <td>{t.assignee?.name || "Unassigned"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No tickets yet"
            detail="New tickets will appear here when they are created."
          />
        )}
      </section>
    </>
  );
}

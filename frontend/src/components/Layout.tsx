import { NavLink, Outlet, useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  AppWindow,
  Bell,
  Boxes,
  CheckCheck,
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useState } from "react";

const nav: {
  label: string;
  items: [string, string, LucideIcon, string[]][];
}[] = [
  {
    label: "Workspace",
    items: [
      [
        "Overview",
        "/",
        LayoutDashboard,
        ["ADMIN", "MANAGER", "EMPLOYEE", "IT_SUPPORT"],
      ],
      [
        "Tickets",
        "/tickets",
        ClipboardList,
        ["ADMIN", "MANAGER", "EMPLOYEE", "IT_SUPPORT"],
      ],
      ["My requests", "/requests", Activity, ["EMPLOYEE"]],
      ["Approvals", "/approvals", CheckCheck, ["MANAGER"]],
    ],
  },
  {
    label: "Resources",
    items: [
      [
        "Asset inventory",
        "/assets",
        Boxes,
        ["ADMIN", "IT_SUPPORT", "EMPLOYEE"],
      ],
      [
        "Applications",
        "/applications",
        AppWindow,
        ["ADMIN", "IT_SUPPORT"],
      ],
    ],
  },
  {
    label: "Administration",
    items: [["People", "/people", Users, ["ADMIN", "MANAGER"]]],
  },
];

function BrandMark() {
  return (
    <svg className="brand-symbol" viewBox="0 0 36 36" aria-hidden="true">
      <rect x="3" y="3" width="13" height="13" rx="4" fill="currentColor" />
      <rect
        x="20"
        y="3"
        width="13"
        height="13"
        rx="4"
        fill="currentColor"
        opacity=".72"
      />
      <rect
        x="3"
        y="20"
        width="13"
        height="13"
        rx="4"
        fill="currentColor"
        opacity=".72"
      />
      <path
        d="M22 22h9v9h-9z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navg = useNavigate();
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { data: notifications } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.get("/notifications").then((r) => r.data.notifications),
    refetchInterval: 30000,
  });
  const { data: searchData, isFetching: searching } = useQuery({
    queryKey: ["global-search", search],
    queryFn: () =>
      api.get("/search", { params: { q: search } }).then((r) => r.data.results),
    enabled: search.trim().length >= 2 && searchOpen,
  });
  const { data: approvals } = useQuery({
    queryKey: ["approvals"],
    queryFn: () =>
      api.get("/approvals").then((r) => r.data.requests),
    enabled: user?.role === "MANAGER",
    refetchInterval: 30000,
  });
  const count = notifications?.filter((n: any) => !n.read).length || 0;
  const pendingApprovalCount =
    approvals?.filter((request: any) => request.status === "PENDING_APPROVAL")
      .length || 0;
  const links = nav
    .map((group) => ({
      ...group,
      items: group.items.filter((x) => x[3].includes(user?.role || "")),
    }))
    .filter((group) => group.items.length);
  const initials =
    user?.name
      ?.split(" ")
      .map((x) => x[0])
      .join("")
      .slice(0, 2) || "DF";
  const closeMenus = () => {
    setSearchOpen(false);
    setProfileOpen(false);
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <BrandMark />
          </div>
          <span>
            deskflow<span className="brand-dot">.</span>
          </span>
          <button
            className="icon-btn mobile-close"
            onClick={() => setMobile(false)}
            aria-label="Close navigation"
          >
            <X />
          </button>
        </div>
        <div className="nav-scroll">
          {links.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.items.map(([label, path, Icon]) => (
                <NavLink
                  key={String(path)}
                  to={String(path)}
                  end={path === "/"}
                  onClick={() => setMobile(false)}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? "active" : ""}`
                  }
                >
                  <Icon size={18} />
                  <span>{String(label)}</span>
                  {label === "Approvals" && pendingApprovalCount > 0 && (
                    <i className="nav-count">{pendingApprovalCount}</i>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="profile-mini">
            <div className="avatar">{initials}</div>
            <div className="profile-info">
              <strong>{user?.name}</strong>
              <small>{user?.role?.replace("_", " ")}</small>
            </div>
            <button
              className="icon-btn"
              title="Sign out"
              onClick={() => {
                logout();
                navg("/login");
              }}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      {mobile && (
        <div className="mobile-scrim" onClick={() => setMobile(false)} />
      )}
      <main className="main-area">
        <header className="topbar">
          <button
            className="icon-btn mobile-menu"
            onClick={() => setMobile(true)}
            aria-label="Open navigation"
          >
            <Menu />
          </button>
          <div className="breadcrumbs">
            <span>DeskFlow</span>
            <b>/</b>
            <strong>Workspace</strong>
          </div>
          <div className="top-actions">
            <div className={`global-search ${searchOpen ? "is-open" : ""}`}>
              <div className="search-pill">
                <Search size={16} />
                <input
                  value={search}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setSearchOpen(false);
                      setSearch("");
                    }
                  }}
                  placeholder="Search anything"
                  aria-label="Search anything"
                />
              </div>
              {searchOpen && search.trim().length >= 2 && (
                <div className="search-results">
                  <div className="search-results-head">
                    {searching ? "Searching…" : "Search results"}
                  </div>
                  {searchData?.length
                    ? searchData.map((r: any, i: number) => (
                        <button
                          className="search-result"
                          key={`${r.type}-${i}`}
                          onClick={() => {
                            closeMenus();
                            navg(r.path);
                          }}
                        >
                          <span className="search-result-type">{r.type}</span>
                          <span className="search-result-copy">
                            <b>{r.label}</b>
                            <small>{r.detail}</small>
                          </span>
                          <span className="search-result-arrow">↗</span>
                        </button>
                      ))
                    : !searching && (
                        <div className="search-empty">
                          No matching records found.
                        </div>
                      )}
                </div>
              )}
            </div>
            <button
              className="icon-btn notification-btn"
              title="Notifications"
              onClick={() => {
                closeMenus();
                navg("/notifications");
              }}
            >
              <Bell size={19} />
              {count > 0 && <i />}
            </button>
            <div className="top-divider" />
            <div className="profile-menu-wrap">
              <button
                className={`top-user ${profileOpen ? "active" : ""}`}
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setSearchOpen(false);
                }}
                aria-expanded={profileOpen}
                aria-label="Open account menu"
              >
                <div className="avatar small">{initials}</div>
                <ChevronDown size={14} />
              </button>
              {profileOpen && (
                <div className="profile-dropdown">
                  <div className="profile-dropdown-user">
                    <div className="avatar">{initials}</div>
                    <div>
                      <b>{user?.name}</b>
                      <small>{user?.email}</small>
                    </div>
                  </div>
                  <div className="profile-dropdown-meta">
                    <span>{user?.role?.replace("_", " ")}</span>
                    <span>{user?.department}</span>
                  </div>
                  <button
                    onClick={() => {
                      closeMenus();
                      navg("/notifications");
                    }}
                  >
                    <Bell size={15} /> Notifications
                  </button>
                  <button
                    className="signout-item"
                    onClick={() => {
                      logout();
                      navg("/login");
                    }}
                  >
                    <LogOut size={15} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div
          className="page-content"
          onClick={() => {
            if (searchOpen || profileOpen) closeMenus();
          }}
        >
          <Outlet />
        </div>
        <footer className="footer">
          <span>© 2026 DeskFlow</span>
          <span>
            Service management workspace <b>·</b> v1.0.0
          </span>
        </footer>
      </main>
    </div>
  );
}

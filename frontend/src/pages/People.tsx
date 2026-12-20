import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, messageOf } from "../lib/api";
import {
  PageHeader,
  Button,
  SearchBox,
  Loading,
  Empty,
} from "../components/Shared";
import { Plus, X, Users, UserCheck, Pencil, Eye, KeyRound, Copy } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const emptyForm = () => ({
  name: "",
  email: "",
  password: "Welcome123!",
  role: "EMPLOYEE",
  department: "Engineering",
  designation: "Team Member",
  reportingManager: "",
  isActive: true,
});

export default function People() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  useEffect(() => setSearch(searchParams.get("search") || ""), [searchParams]);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState("overview");
  const [error, setError] = useState("");
  const [resetUser, setResetUser] = useState<any>(null);
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const { data, isLoading } = useQuery({
    queryKey: ["users"],
    queryFn: () => api.get("/users").then((r) => r.data.users),
  });
  const save = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id?: string;
      payload: Record<string, unknown>;
    }) =>
      id ? api.patch(`/users/${id}`, payload) : api.post("/users", payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] });
      setModal(false);
      setEditing(null);
      setError("");
      setForm(emptyForm());
    },
    onError: (e) => setError(messageOf(e)),
  });
  const resetPassword = useMutation({
    mutationFn: (id: string) => api.post(`/users/${id}/reset-password`).then((r) => r.data),
    onSuccess: (data) => {
      setResetError("");
      setTemporaryPassword(data.temporaryPassword);
    },
    onError: (e) => setResetError(messageOf(e)),
  });
  const profileQuery = useQuery({
    queryKey: ["employee-profile", profileId],
    queryFn: () =>
      api.get(`/users/${profileId}/profile`).then((r) => r.data),
    enabled: !!profileId,
  });
  if (isLoading) return <Loading />;
  const list = (data || []).filter((u: any) =>
    `${u.name} ${u.email} ${u.department} ${u.role}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const managers = (data || []).filter(
    (u: any) => u.role === "MANAGER" && u.isActive,
  );
  const availableManagers = managers.filter(
    (u: any) => u.id !== editing?.id,
  );
  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm());
    setError("");
    setModal(true);
  };
  const openEdit = (user: any) => {
    setEditing(user);
    setForm({
      name: user.name,
      email: user.email,
      password: "",
      role: user.role,
      department: user.department || "",
      designation: user.designation || "",
      reportingManager:
        user.reportingManager?._id || user.reportingManager?.id || "",
      isActive: user.isActive,
    });
    setError("");
    setModal(true);
  };
  const closeModal = () => {
    setModal(false);
    setEditing(null);
    setError("");
  };
  const openProfile = (id: string) => {
    setProfileId(id);
    setProfileTab("overview");
  };
  const formatDate = (value?: string) =>
    value
      ? new Intl.DateTimeFormat("en", {
          dateStyle: "medium",
          timeStyle: value.includes("T") ? "short" : undefined,
        }).format(new Date(value))
      : "—";
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const payload: Record<string, unknown> = {
      name: form.name,
      email: form.email,
      role: form.role,
      department: form.department,
      designation: form.designation,
      reportingManager:
        form.role === "EMPLOYEE" ? form.reportingManager || null : null,
    };
    if (editing) {
      payload.isActive = form.isActive;
    } else {
      payload.password = form.password;
    }
    save.mutate({ id: editing?.id, payload });
  };
  return (
    <>
      <PageHeader
        eyebrow="ORGANIZATION"
        title="People"
        description={
          isAdmin
            ? "Manage employee accounts, roles and reporting relationships."
            : "View your direct reports and their organization details."
        }
        action={
          isAdmin ? (
            <Button onClick={openAdd}>
              <Plus size={17} /> Add person
            </Button>
          ) : undefined
        }
      />
      <div className="people-stats">
        <div className="panel">
          <Users />
          <span>Active people</span>
          <strong>{data?.filter((u: any) => u.isActive).length || 0}</strong>
        </div>
        <div className="panel">
          <UserCheck />
          <span>Managers</span>
          <strong>{managers.length}</strong>
        </div>
      </div>
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search people, teams or roles…"
        />
        <span className="result-count">{list.length} people</span>
      </div>
      <section className="panel table-panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Person</th>
                <th>Employee ID</th>
                <th>Department</th>
                <th>Role</th>
                <th>Reporting manager</th>
                <th>Account</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {list.map((u: any) => (
                <tr key={u.id}>
                  <td>
                    <div className="person-cell">
                      <div className="avatar tiny">
                        {u.name
                          .split(" ")
                          .map((x: string) => x[0])
                          .join("")
                          .slice(0, 2)}
                      </div>
                      <button
                        type="button"
                        className="person-link"
                        onClick={() => openProfile(u.id)}
                      >
                        <b>{u.name}</b>
                        <small>{u.email}</small>
                      </button>
                    </div>
                  </td>
                  <td className="ticket-id">{u.employeeId || "—"}</td>
                  <td>{u.department}</td>
                  <td>
                    <span className="role-pill">
                      {u.role.replace("_", " ")}
                    </span>
                  </td>
                  <td>{u.reportingManager?.name || "—"}</td>
                  <td>
                    <span
                      className={`account-state ${u.isActive ? "active" : "inactive"}`}
                    >
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  {isAdmin && (
                    <td>
                      <div className="profile-actions">
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => openProfile(u.id)}
                          aria-label={`View ${u.name}`}
                        >
                          <Eye size={14} /> View
                        </button>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => openEdit(u)}
                          aria-label={`Edit ${u.name}`}
                        >
                          <Pencil size={14} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => {
                            setResetUser(u);
                            setTemporaryPassword("");
                            setResetError("");
                          }}
                          aria-label={`Reset password for ${u.name}`}
                        >
                          <KeyRound size={14} /> Reset password
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && <Empty title="No people found" />}
        </div>
      </section>
      {modal && isAdmin && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={submit}>
            <div className="modal-head">
              <div>
                <span className="eyebrow">ORGANIZATION</span>
                <h2>{editing ? "Edit person" : "Add a person"}</h2>
                <p>
                  {editing
                    ? "Update this account and its organization details."
                    : "Create an account and assign access."}
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={closeModal}
                aria-label="Close"
              >
                <X />
              </button>
            </div>
            {error && <div className="alert-error">{error}</div>}
            <label className="field-label">
              Full name
              <input
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label className="field-label">
              Work email
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <div className="form-row">
              <label className="field-label">
                Role
                <select
                  className="people-select"
                  value={form.role}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      role: e.target.value,
                      reportingManager: "",
                    })
                  }
                >
                  {["EMPLOYEE", "MANAGER", "IT_SUPPORT", "ADMIN"].map((x) => (
                    <option key={x} value={x}>
                      {x.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Department
                <input
                  value={form.department}
                  onChange={(e) =>
                    setForm({ ...form, department: e.target.value })
                  }
                />
              </label>
            </div>
            <label className="field-label">
              Designation
              <input
                value={form.designation}
                onChange={(e) =>
                  setForm({ ...form, designation: e.target.value })
                }
              />
            </label>
            {editing && (
              <label className="field-label">
                Employee ID
                <input readOnly value={editing.employeeId || "—"} />
              </label>
            )}
            {form.role === "EMPLOYEE" && (
              <label className="field-label">
                Reporting manager
                <select
                  className="people-select"
                  required
                  value={form.reportingManager}
                  onChange={(e) =>
                    setForm({ ...form, reportingManager: e.target.value })
                  }
                >
                  <option value="" disabled>
                    Select manager
                  </option>
                  {availableManagers.map((m: any) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {editing ? (
              <label className="field-checkbox">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                />
                Active account
              </label>
            ) : (
              <label className="field-label">
                Temporary password
                <input
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                />
              </label>
            )}
            <div className="modal-actions">
              <Button variant="secondary" onClick={closeModal}>
                Cancel
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending
                  ? editing
                    ? "Saving…"
                    : "Creating…"
                  : editing
                    ? "Save changes"
                    : "Create account"}
              </Button>
            </div>
          </form>
        </div>
      )}
      {resetUser && isAdmin && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-head">
              <div>
                <span className="eyebrow">PASSWORD RESET</span>
                <h2>{temporaryPassword ? "Temporary password" : "Reset password"}</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setResetUser(null);
                  setTemporaryPassword("");
                  setCopied(false);
                }}
                aria-label="Close"
              >
                <X />
              </button>
            </div>
            {resetError && <div className="alert-error">{resetError}</div>}
            {temporaryPassword ? (
              <>
                <p>
                  This password will only be displayed once. Share it securely with{" "}
                  <b>{resetUser.name}</b>.
                </p>
                <div className="password-wrap">
                  <input readOnly value={temporaryPassword} />
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(temporaryPassword);
                      setCopied(true);
                    }}
                    aria-label="Copy temporary password"
                  >
                    <Copy size={17} />
                  </button>
                </div>
                {copied && <small>Copied to clipboard.</small>}
                <div className="modal-actions">
                  <Button onClick={() => {
                    setResetUser(null);
                    setTemporaryPassword("");
                    setCopied(false);
                  }}>
                    Done
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p>
                  Reset the password for <b>{resetUser.name}</b> ({resetUser.email})?
                  The user will be required to change their password after the next login.
                </p>
                <div className="modal-actions">
                  <Button variant="secondary" onClick={() => setResetUser(null)}>
                    Cancel
                  </Button>
                  <Button
                    disabled={resetPassword.isPending}
                    onClick={() => resetPassword.mutate(resetUser.id)}
                  >
                    {resetPassword.isPending ? "Resetting…" : "Confirm reset"}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {profileId && (
        <div className="modal-backdrop">
          <div className="employee-profile-modal">
            <div className="modal-head">
              <div>
                <span className="eyebrow">EMPLOYEE 360° PROFILE</span>
                <h2>{profileQuery.data?.employee?.name || "Employee profile"}</h2>
                <p>
                  {profileQuery.data?.employee?.employeeId || "Employee"} ·{" "}
                  {profileQuery.data?.employee?.designation || ""}
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setProfileId(null)}
                aria-label="Close profile"
              >
                <X />
              </button>
            </div>
            {profileQuery.isLoading && <Loading />}
            {profileQuery.isError && (
              <div className="alert-error">{messageOf(profileQuery.error)}</div>
            )}
            {profileQuery.data && (
              <>
                <div className="profile-tabs" role="tablist">
                  {[
                    ["overview", "Overview"],
                    ["assets", "Assigned Assets"],
                    ["applications", "Applications"],
                    ["tickets", "Tickets"],
                    ["requests", "Requests"],
                  ].map(([key, label]) => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={profileTab === key}
                      className={profileTab === key ? "active" : ""}
                      onClick={() => setProfileTab(key)}
                      key={key}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {profileTab === "overview" && (
                  <div className="profile-grid">
                    {[
                      ["Employee ID", profileQuery.data.employee.employeeId || "—"],
                      ["Name", profileQuery.data.employee.name],
                      ["Email", profileQuery.data.employee.email],
                      ["Department", profileQuery.data.employee.department || "—"],
                      ["Designation", profileQuery.data.employee.designation || "—"],
                      ["Reporting manager", profileQuery.data.employee.reportingManager?.name || "—"],
                      ["Joining date", formatDate(profileQuery.data.employee.createdAt)],
                      ["Employment status", profileQuery.data.employee.isActive ? "Active" : "Inactive"],
                    ].map(([label, value]) => (
                      <div className="profile-detail" key={label}>
                        <span>{label}</span>
                        <strong>{value}</strong>
                      </div>
                    ))}
                  </div>
                )}

                {profileTab === "assets" && (
                  <div className="profile-list">
                    {profileQuery.data.assets.map((asset: any) => (
                      <div className="profile-list-row" key={asset.id}>
                        <div>
                          <strong>{asset.name}</strong>
                          <small>{asset.assetTag}</small>
                        </div>
                        <span className="status-pill">{asset.status.replace("_", " ")}</span>
                      </div>
                    ))}
                    {!profileQuery.data.assets.length && <Empty title="No assets assigned" />}
                  </div>
                )}

                {profileTab === "applications" && (
                  <div className="profile-list">
                    {profileQuery.data.applications.map((app: any) => (
                      <div className="profile-list-row" key={app.id}>
                        <div>
                          <strong>{app.name}</strong>
                          <small>{app.accessRole || "—"}</small>
                        </div>
                        <span className="status-pill active">{app.status}</span>
                      </div>
                    ))}
                    {!profileQuery.data.applications.length && (
                      <Empty title="No provisioned application access" />
                    )}
                  </div>
                )}

                {profileTab === "tickets" && (
                  <div className="profile-list">
                    {profileQuery.data.tickets.map((ticket: any) => (
                      <div className="profile-ticket" key={ticket.id}>
                        <div className="profile-ticket-head">
                          <div>
                            <strong>{ticket.ticketNumber}</strong>
                            <span>{ticket.title}</span>
                          </div>
                          <span className="status-pill">{ticket.status.replace("_", " ")}</span>
                        </div>
                        <div className="profile-ticket-meta">
                          <span>Priority: <b>{ticket.priority}</b></span>
                          <span>Assigned to: <b>{ticket.assignee?.name || "Unassigned"}</b></span>
                          <span>Created: <b>{formatDate(ticket.createdAt)}</b></span>
                        </div>
                        {!!ticket.history?.length && (
                          <div className="ticket-history">
                            {ticket.history.map((entry: any, index: number) => (
                              <div key={`${ticket.id}-${index}`}>
                                <b>{entry.action}</b>
                                <span>{entry.detail}</span>
                                <small>{formatDate(entry.createdAt)}</small>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    {!profileQuery.data.tickets.length && <Empty title="No tickets found" />}
                  </div>
                )}

                {profileTab === "requests" && (
                  <div className="profile-list">
                    {profileQuery.data.requests.map((request: any) => (
                      <div className="profile-list-row" key={request.id}>
                        <div>
                          <strong>{request.requestNumber}</strong>
                          <small>
                            {request.kind} · {request.item}
                            {request.accessLevel ? ` · ${request.accessLevel}` : ""}
                          </small>
                        </div>
                        <span className="status-pill">{request.status.replace("_", " ")}</span>
                      </div>
                    ))}
                    {!profileQuery.data.requests.length && <Empty title="No requests found" />}
                  </div>
                )}

              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

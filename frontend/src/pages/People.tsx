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
import { Plus, X, Users, UserCheck, Pencil } from "lucide-react";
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
  const [error, setError] = useState("");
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
                      <span>
                        <b>{u.name}</b>
                        <small>{u.email}</small>
                      </span>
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
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() => openEdit(u)}
                        aria-label={`Edit ${u.name}`}
                      >
                        <Pencil size={14} /> Edit
                      </button>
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
    </>
  );
}

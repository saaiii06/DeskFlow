import { useEffect, useState } from "react";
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
import { Plus, X, Users, UserCheck } from "lucide-react";
export default function People() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  useEffect(() => setSearch(searchParams.get("search") || ""), [searchParams]);
  const [modal, setModal] = useState(false),
    [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "Welcome123!",
    role: "EMPLOYEE",
    department: "Engineering",
    designation: "Team Member",
    employeeId: "",
    reportingManager: "",
  });
  const { data, isLoading } = useQuery({
    queryKey: ["users"],
    queryFn: () => api.get("/users").then((r) => r.data.users),
  });
  const create = useMutation({
    mutationFn: () => {
      const payload: any = {
        ...form,
        reportingManager:
          form.role === "EMPLOYEE" ? form.reportingManager || null : null,
      };
      if (!payload.employeeId?.trim()) delete payload.employeeId;
      return api.post("/users", payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] });
      setModal(false);
      setError("");
      setForm({
        name: "",
        email: "",
        password: "Welcome123!",
        role: "EMPLOYEE",
        department: "Engineering",
        designation: "Team Member",
        employeeId: "",
        reportingManager: "",
      });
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
  return (
    <>
      <PageHeader
        eyebrow="ORGANIZATION"
        title="People"
        description="Manage employee accounts, roles and reporting relationships."
        action={
          <Button
            onClick={() => {
              setError("");
              setModal(true);
            }}
          >
            <Plus size={17} /> Add person
          </Button>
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
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && <Empty title="No people found" />}
        </div>
      </section>
      {modal && (
        <div className="modal-backdrop">
          <form
            className="modal"
            onSubmit={(e) => {
              e.preventDefault();
              setError("");
              create.mutate();
            }}
          >
            <div className="modal-head">
              <div>
                <span className="eyebrow">ORGANIZATION</span>
                <h2>Add a person</h2>
                <p>Create an account and assign access.</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setModal(false)}
              >
                <X />
              </button>
            </div>
            {error && <div className="alert-error">{error}</div>}
            <label className="field-label">
              Full name
              <input
                required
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
                    <option value={x}>{x.replace("_", " ")}</option>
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
            {form.role === "EMPLOYEE" && (
              <label className="field-label">
                Reporting manager
                <select
                  required
                  value={form.reportingManager}
                  onChange={(e) =>
                    setForm({ ...form, reportingManager: e.target.value })
                  }
                >
                  <option value="" disabled>
                    Select manager
                  </option>
                  {managers.map((m: any) => (
                    <option value={m.id}>{m.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="field-label">
              Temporary password
              <input
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </label>
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? "Creating…" : "Create account"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

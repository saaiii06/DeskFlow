import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, messageOf } from "../lib/api";
import {
  PageHeader,
  Button,
  Status,
  Loading,
  Empty,
} from "../components/Shared";
import { Plus, X, Monitor, AppWindow, ArrowUpRight } from "lucide-react";
export function Requests() {
  const qc = useQueryClient();
  const [modal, setModal] = useState(false),
    [kind, setKind] = useState<"ASSET" | "ACCESS">("ASSET"),
    [item, setItem] = useState("Laptop"),
    [justification, setJustification] = useState(""),
    [error, setError] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["requests"],
    queryFn: () => api.get("/asset-requests").then((r) => r.data.requests),
  });
  const create = useMutation<unknown, Error, void>({
    mutationFn: async () => {
      if (kind === "ASSET")
        return api.post("/asset-requests", { item, justification });
      return api.post("/access-requests", {
        applicationId: item,
        justification,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["requests"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setModal(false);
      setJustification("");
    },
    onError: (e) => setError(messageOf(e)),
  });
  const { data: apps } = useQuery({
    queryKey: ["applications"],
    queryFn: () => api.get("/applications").then((r) => r.data.applications),
  });
  if (isLoading) return <Loading />;
  return (
    <>
      <PageHeader
        eyebrow="EMPLOYEE SERVICES"
        title="My requests"
        description="Follow your hardware and application access requests."
        action={
          <Button onClick={() => setModal(true)}>
            <Plus size={17} /> New request
          </Button>
        }
      />
      <div className="request-summary">
        <div>
          <span>All requests</span>
          <strong>{data?.length || 0}</strong>
        </div>
        <div>
          <span>Awaiting approval</span>
          <strong>
            {data?.filter((r: any) => r.status === "PENDING_APPROVAL").length ||
              0}
          </strong>
        </div>
        <div>
          <span>Completed</span>
          <strong>
            {data?.filter((r: any) => r.status === "COMPLETED").length || 0}
          </strong>
        </div>
      </div>
      <section className="panel table-panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Request</th>
                <th>Type</th>
                <th>Submitted</th>
                <th>Status</th>
                <th>Manager</th>
              </tr>
            </thead>
            <tbody>
              {(data || []).map((r: any) => (
                <tr key={r._id}>
                  <td className="ticket-id">{r.requestNumber}</td>
                  <td className="subject-cell">
                    {r.item}{" "}
                    {r.accessLevel && (
                      <small className="sub-cell">· {r.accessLevel}</small>
                    )}
                  </td>
                  <td>
                    {r.kind === "ASSET" ? "Hardware" : "Application access"}
                  </td>
                  <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td>
                    <Status value={r.status} />
                  </td>
                  <td>{r.manager?.name || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data?.length && (
            <Empty
              title="No requests yet"
              detail="Create a hardware or application access request to get started."
            />
          )}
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
                <span className="eyebrow">EMPLOYEE SERVICES</span>
                <h2>New service request</h2>
                <p>Your manager will be notified for approval.</p>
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
            <div className="choice-grid">
              <button
                type="button"
                className={kind === "ASSET" ? "choice active" : "choice"}
                onClick={() => {
                  setKind("ASSET");
                  setItem("Laptop");
                }}
              >
                <Monitor size={20} />
                <b>Hardware</b>
                <small>Request a device or equipment</small>
              </button>
              <button
                type="button"
                className={kind === "ACCESS" ? "choice active" : "choice"}
                onClick={() => {
                  setKind("ACCESS");
                  setItem(apps?.[0]?._id || "");
                }}
              >
                <AppWindow size={20} />
                <b>Application access</b>
                <small>Request software permissions</small>
              </button>
            </div>
            {kind === "ASSET" ? (
              <label className="field-label">
                Equipment needed
                <select value={item} onChange={(e) => setItem(e.target.value)}>
                  {[
                    "Laptop",
                    "Monitor",
                    "Keyboard",
                    "Mouse",
                    "Headset",
                    "Other",
                  ].map((x) => (
                    <option>{x}</option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <label className="field-label">
                  Application
                  <select
                    value={item}
                    onChange={(e) => setItem(e.target.value)}
                  >
                    {(apps || []).map((a: any) => (
                      <option value={a._id}>{a.name}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <label className="field-label">
              Business justification
              <textarea
                required
                minLength={10}
                rows={3}
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                placeholder="Explain why this is needed for your role…"
              />
            </label>
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? "Submitting…" : "Submit request"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
export function Approvals() {
  const qc = useQueryClient();
  const [reason, setReason] = useState<Record<string, string>>({});
  const { data, isLoading } = useQuery({
    queryKey: ["approvals"],
    queryFn: () => api.get("/approvals").then((r) => r.data.requests),
  });
  const decide = useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: string;
      decision: "APPROVED" | "REJECTED";
    }) =>
      api.patch(`/approvals/${id}`, {
        decision,
        reason: reason[id] || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["approvals"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  if (isLoading) return <Loading />;
  const pendingApprovals = (data || [])
    .filter((request: any) => request.status === "PENDING_APPROVAL")
    .sort(
      (a: any, b: any) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  const previousApprovals = (data || [])
    .filter((request: any) => request.status !== "PENDING_APPROVAL")
    .sort((a: any, b: any) => {
      const aUpdated =
        a.updatedAt || a.fulfilledAt || a.decidedAt || a.createdAt;
      const bUpdated =
        b.updatedAt || b.fulfilledAt || b.decidedAt || b.createdAt;
      return (
        new Date(bUpdated).getTime() - new Date(aUpdated).getTime()
      );
    });
  return (
    <>
      <PageHeader
        eyebrow="MANAGER WORKSPACE"
        title="Approvals"
        description="Review and decide requests submitted by your direct reports."
      />
      <div className="request-summary">
        <div>
          <span>Pending review</span>
          <strong>
            {data?.filter((r: any) => r.status === "PENDING_APPROVAL").length ||
              0}
          </strong>
        </div>
        <div>
          <span>Approved</span>
          <strong>
            {data?.filter(
              (r: any) => r.status === "APPROVED" || r.status === "COMPLETED",
            ).length || 0}
          </strong>
        </div>
        <div>
          <span>Declined</span>
          <strong>
            {data?.filter((r: any) => r.status === "REJECTED").length || 0}
          </strong>
        </div>
      </div>
      <section className="approval-section">
        <div className="approval-section-heading">
          <h2>Pending Approvals</h2>
          <span>{pendingApprovals.length}</span>
        </div>
        <div className="approval-list">
          {pendingApprovals.map((r: any) => (
            <div className="panel approval-card pending" key={r._id}>
            <div className="approval-main">
              <div className="request-icon">
                {r.kind === "ASSET" ? (
                  <Monitor size={20} />
                ) : (
                  <AppWindow size={20} />
                )}
              </div>
              <div className="approval-content">
                <div className="approval-top">
                  <span className="ticket-id">{r.requestNumber}</span>
                  <Status value={r.status} />
                </div>
                <h3>
                  {r.item}
                  {r.accessLevel ? ` · ${r.accessLevel}` : ""}
                </h3>
                <p>{r.justification}</p>
                <div className="approval-meta">
                  <span>
                    {r.requester?.name || "Employee"} ·{" "}
                    {r.requester?.department || "Team"}
                  </span>
                  <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
            {r.status === "PENDING_APPROVAL" && (
              <div className="approval-controls">
                <input
                  value={reason[r._id] || ""}
                  onChange={(e) =>
                    setReason({ ...reason, [r._id]: e.target.value })
                  }
                  placeholder="Rejection reason (required to reject)"
                />
                <div>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      decide.mutate({ id: r._id, decision: "REJECTED" })
                    }
                    disabled={decide.isPending || !(reason[r._id] || "").trim()}
                  >
                    Decline
                  </Button>
                  <Button
                    onClick={() =>
                      decide.mutate({ id: r._id, decision: "APPROVED" })
                    }
                    disabled={decide.isPending}
                  >
                    Approve request
                  </Button>
                </div>
              </div>
            )}
            </div>
          ))}
          {!pendingApprovals.length && (
            <div className="panel approval-empty">
              <Empty
                title="No pending approvals"
                detail="There are no requests awaiting your approval."
              />
            </div>
          )}
        </div>
      </section>
      <section className="approval-section">
        <div className="approval-section-heading">
          <h2>Previous Approvals</h2>
          <span>{previousApprovals.length}</span>
        </div>
        <div className="approval-list">
          {previousApprovals.map((r: any) => (
            <div className="panel approval-card processed" key={r._id}>
              <div className="approval-main">
                <div className="request-icon">
                  {r.kind === "ASSET" ? (
                    <Monitor size={20} />
                  ) : (
                    <AppWindow size={20} />
                  )}
                </div>
                <div className="approval-content">
                  <div className="approval-top">
                    <span className="ticket-id">{r.requestNumber}</span>
                    <Status value={r.status} />
                  </div>
                  <h3>
                    {r.item}
                    {r.accessLevel ? ` · ${r.accessLevel}` : ""}
                  </h3>
                  <p>{r.justification}</p>
                  <div className="approval-meta">
                    <span>
                      {r.requester?.name || "Employee"} ·{" "}
                      {r.requester?.department || "Team"}
                    </span>
                    <span>
                      Updated{" "}
                      {new Date(
                        r.updatedAt || r.fulfilledAt || r.decidedAt || r.createdAt,
                      ).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {!previousApprovals.length && (
            <div className="panel approval-empty">
              <Empty
                title="No previous approvals"
                detail="Approved, rejected and completed requests will appear here."
              />
            </div>
          )}
        </div>
      </section>
    </>
  );
}

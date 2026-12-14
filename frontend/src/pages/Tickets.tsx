import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, messageOf } from "../lib/api";
import {
  PageHeader,
  Button,
  Status,
  SearchBox,
  Loading,
  Empty,
} from "../components/Shared";
import { Plus, X, MessageSquare, Send, ArrowUpRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
export default function Tickets() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  useEffect(() => setSearch(searchParams.get("search") || ""), [searchParams]);
  const [modal, setModal] = useState(false),
    [selected, setSelected] = useState<any>(null),
    [error, setError] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["tickets"],
    queryFn: () =>
      api
        .get("/tickets", {
          params: { view: user?.role === "IT_SUPPORT" ? "queue" : undefined },
        })
        .then((r) => r.data.tickets),
  });
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "Hardware",
    priority: "Medium",
  });
  const [comment, setComment] = useState("");
  const create = useMutation({
    mutationFn: () => api.post("/tickets", form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tickets"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setModal(false);
      setForm({
        title: "",
        description: "",
        category: "Hardware",
        priority: "Medium",
      });
    },
    onError: (e) => setError(messageOf(e)),
  });
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/tickets/${id}`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tickets"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  const addComment = useMutation({
    mutationFn: () =>
      api.post(`/tickets/${selected._id}/comments`, { body: comment }),
    onSuccess: (r) => {
      setSelected(r.data.ticket);
      setComment("");
      qc.invalidateQueries({ queryKey: ["tickets"] });
    },
  });
  const list = (data || []).filter((t: any) =>
    `${t.ticketNumber} ${t.title} ${t.requester?.name}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  if (isLoading) return <Loading />;
  return (
    <>
      <PageHeader
        eyebrow="SERVICE DESK"
        title="Tickets"
        description="Track, manage and resolve IT support requests."
        action={
          user?.role === "EMPLOYEE" && (
            <Button onClick={() => setModal(true)}>
              <Plus size={17} /> Create ticket
            </Button>
          )
        }
      />
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search tickets or requesters…"
        />
        <div className="toolbar-right">
          <span className="result-count">{list.length} tickets</span>
        </div>
      </div>
      <section className="panel table-panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Subject</th>
                <th>Requester</th>
                <th>Category</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Assignee</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((t: any) => (
                <tr key={t._id}>
                  <td className="ticket-id">{t.ticketNumber}</td>
                  <td className="subject-cell">{t.title}</td>
                  <td>{t.requester?.name || "—"}</td>
                  <td>{t.category}</td>
                  <td>
                    <span
                      className={`priority priority-${t.priority.toLowerCase()}`}
                    >
                      {t.priority}
                    </span>
                  </td>
                  <td>
                    <Status value={t.status} />
                  </td>
                  <td>{t.assignee?.name || "Unassigned"}</td>
                  <td>
                    <button
                      className="row-action"
                      onClick={() => setSelected(t)}
                    >
                      <ArrowUpRight size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && (
            <Empty
              title="No matching tickets"
              detail={
                user?.role === "EMPLOYEE"
                  ? "Try another search or create a new ticket."
                  : "Try another search or check back later."
              }
            />
          )}
        </div>
      </section>
      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(false);
          }}
        >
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
                <span className="eyebrow">NEW REQUEST</span>
                <h2>Create a ticket</h2>
                <p>Tell us what you need help with.</p>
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
              Subject
              <input
                required
                minLength={5}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Laptop won't connect to Wi-Fi"
              />
            </label>
            <div className="form-row">
              <label className="field-label">
                Category
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                >
                  {["Hardware", "Software", "Network", "Access", "Other"].map(
                    (x) => (
                      <option>{x}</option>
                    ),
                  )}
                </select>
              </label>
              <label className="field-label">
                Priority
                <select
                  value={form.priority}
                  onChange={(e) =>
                    setForm({ ...form, priority: e.target.value })
                  }
                >
                  {["Low", "Medium", "High", "Critical"].map((x) => (
                    <option>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field-label">
              Description
              <textarea
                required
                minLength={10}
                rows={4}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Describe the issue and any steps you've tried…"
              />
            </label>
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? "Submitting…" : "Submit ticket"}
              </Button>
            </div>
          </form>
        </div>
      )}
      {selected && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="modal detail-modal">
            <div className="modal-head">
              <div>
                <span className="eyebrow">{selected.ticketNumber}</span>
                <h2>{selected.title}</h2>
                <p>Created {new Date(selected.createdAt).toLocaleString()}</p>
              </div>
              <button className="icon-btn" onClick={() => setSelected(null)}>
                <X />
              </button>
            </div>
            <div className="detail-tags">
              <Status value={selected.status} />
              <span
                className={`priority priority-${selected.priority.toLowerCase()}`}
              >
                {selected.priority} priority
              </span>
              <span className="tag-muted">{selected.category}</span>
            </div>
            <p className="detail-description">{selected.description}</p>
            {["ADMIN", "IT_SUPPORT"].includes(user?.role || "") && (
              <div className="inline-actions">
                <label className="field-label">
                  Update status
                  <select
                    value={selected.status}
                    onChange={(e) => {
                      update.mutate({
                        id: selected._id,
                        status: e.target.value,
                      });
                      setSelected({ ...selected, status: e.target.value });
                    }}
                  >
                    {[
                      "ASSIGNED",
                      "IN_PROGRESS",
                      "RESOLVED",
                      "CLOSED",
                      "REOPENED",
                    ].map((x) => (
                      <option value={x}>{x.replace("_", " ")}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <div className="section-divider">
              <MessageSquare size={16} /> Conversation
            </div>
            <div className="comment-list">
              {(selected.comments || [])
                .filter(
                  (c: any) =>
                    !c.internal ||
                    ["ADMIN", "IT_SUPPORT"].includes(user?.role || ""),
                )
                .map((c: any, i: number) => (
                  <div className="comment" key={i}>
                    <div className="avatar tiny">
                      {String(c.author?.name || "U").slice(0, 1)}
                    </div>
                    <div>
                      <b>{c.author?.name || "Team member"}</b>
                      <small>{new Date(c.createdAt).toLocaleString()}</small>
                      <p>{c.body}</p>
                    </div>
                  </div>
                ))}
              {!(selected.comments || []).length && (
                <p className="muted">
                  No comments yet. Start the conversation below.
                </p>
              )}
            </div>
            {user?.role !== "MANAGER" && (
              <form
                className="comment-compose"
                onSubmit={(e) => {
                  e.preventDefault();
                  addComment.mutate();
                }}
              >
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Write a reply…"
                  required
                />
                <button className="btn primary" disabled={addComment.isPending}>
                  <Send size={15} />
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}

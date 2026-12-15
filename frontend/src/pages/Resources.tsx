import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, messageOf } from "../lib/api";
import {
  PageHeader,
  Button,
  Status,
  Loading,
  Empty,
  SearchBox,
} from "../components/Shared";
import {
  Boxes,
  Plus,
  X,
  Monitor,
  AppWindow,
  ShieldCheck,
  CheckCircle2,
  PackageCheck,
  Laptop,
  Mouse,
  Keyboard,
  Headphones,
  Webcam,
  Smartphone,
  Package,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
export function AssetIcon({ category }: { category: string }) {
  const c = category.toLowerCase();
  if (c.includes("laptop")) return <Laptop size={32} />;
  if (c.includes("mouse")) return <Mouse size={32} />;
  if (c.includes("keyboard")) return <Keyboard size={32} />;
  if (c.includes("head")) return <Headphones size={32} />;
  if (c.includes("webcam")) return <Webcam size={32} />;
  if (c.includes("mobile")) return <Smartphone size={32} />;
  if (c.includes("accessory") || c.includes("dock"))
    return <Package size={32} />;
  return <Monitor size={32} />;
}
export function Assets() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  useEffect(() => setSearch(searchParams.get("search") || ""), [searchParams]);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({
      name: "",
      category: "Laptop",
      brand: "",
      model: "",
      serialNumber: "",
    }),
    [error, setError] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["assets"],
    queryFn: () => api.get("/assets").then((r) => r.data.assets),
  });
  const { data: fulfillment } = useQuery({
    queryKey: ["fulfillment"],
    queryFn: () => api.get("/fulfillment").then((r) => r.data),
    enabled: ["ADMIN", "IT_SUPPORT"].includes(user?.role || ""),
  });
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const allocate = useMutation({
    mutationFn: ({ id, assetId }: { id: string; assetId: string }) =>
      api.post(`/asset-requests/${id}/allocate`, { assetId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["assets"] });
      qc.invalidateQueries({ queryKey: ["fulfillment"] });
    },
  });
  const create = useMutation({
    mutationFn: () => api.post("/assets", form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["assets"] });
      setModal(false);
    },
    onError: (e) => setError(messageOf(e)),
  });
  const categories = [
    "All",
    "Laptop",
    "Monitor",
    "Mouse",
    "Keyboard",
    "Headset",
    "Headphones",
    "Docking Station",
    "Webcam",
    "Mobile Phone",
    "Accessory",
    "Other",
  ];
  const list = (data || []).filter(
    (a: any) =>
      `${a.assetTag} ${a.name} ${a.category} ${a.brand}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (categoryFilter === "All" || a.category === categoryFilter),
  );
  if (isLoading) return <Loading />;
  return (
    <>
      <PageHeader
        eyebrow="RESOURCE MANAGEMENT"
        title={user?.role === "EMPLOYEE" ? "My assets" : "Asset inventory"}
        description={
          user?.role === "EMPLOYEE"
            ? "Hardware currently assigned to you."
            : "Keep track of company devices, availability and allocation."
        }
        action={
          ["ADMIN", "IT_SUPPORT"].includes(user?.role || "") && (
            <Button onClick={() => setModal(true)}>
              <Plus size={17} /> Add asset
            </Button>
          )
        }
      />
      <div className="toolbar asset-toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder="Search by asset, tag or category…"
        />
        <span className="result-count">{list.length} assets</span>
      </div>
      <div className="category-filter-row">
        {categories.map((c) => (
          <button
            key={c}
            className={`category-filter ${categoryFilter === c ? "active" : ""}`}
            onClick={() => setCategoryFilter(c)}
          >
            {c}
          </button>
        ))}
      </div>
      {["ADMIN", "IT_SUPPORT"].includes(user?.role || "") &&
        fulfillment?.requests?.some((r: any) => r.kind === "ASSET") && (
          <section className="panel fulfillment-panel">
            <div className="panel-heading">
              <div>
                <h3>Approved asset requests</h3>
                <p>Allocate available inventory to approved requests.</p>
              </div>
            </div>
            {fulfillment.requests
              .filter((r: any) => r.kind === "ASSET")
              .map((r: any) => (
                <div className="fulfillment-row" key={r._id}>
                  <div>
                    <b>{r.item}</b>
                    <small>
                      {r.requestNumber} · {r.requester?.name}
                    </small>
                  </div>
                  <select
                    value={allocations[r._id] || ""}
                    onChange={(e) =>
                      setAllocations({
                        ...allocations,
                        [r._id]: e.target.value,
                      })
                    }
                  >
                    <option value="">Select available asset</option>
                    {fulfillment.assets.map((a: any) => (
                      <option value={a._id}>
                        {a.assetTag} · {a.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    disabled={!allocations[r._id] || allocate.isPending}
                    onClick={() =>
                      allocate.mutate({
                        id: r._id,
                        assetId: allocations[r._id],
                      })
                    }
                  >
                    <PackageCheck size={15} /> Allocate
                  </Button>
                </div>
              ))}
          </section>
        )}
      <div className="asset-grid">
        {list.map((a: any) => (
          <div className="panel asset-card" key={a._id}>
            <div className="asset-visual">
              <div className="asset-device">
                <AssetIcon category={a.category} />
              </div>
              <span className={`asset-state ${a.status.toLowerCase()}`}>
                {a.status.replace("_", " ")}
              </span>
            </div>
            <div className="asset-card-body">
              <span className="eyebrow">{a.assetTag}</span>
              <h3>{a.name}</h3>
              <p>
                {[a.brand, a.model].filter(Boolean).join(" · ") || a.category}
              </p>
              <div className="asset-meta">
                <span>{a.category}</span>
                <span>{a.assignedTo?.name || "Unassigned"}</span>
              </div>
            </div>
          </div>
        ))}
        {!list.length && (
          <div className="panel asset-empty">
            <Empty
              title="No assets found"
              detail="Try a different search or add inventory."
            />
          </div>
        )}
      </div>
      {modal && (
        <div className="modal-backdrop">
          <form
            className="modal"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <div className="modal-head">
              <div>
                <span className="eyebrow">INVENTORY</span>
                <h2>Add an asset</h2>
                <p>Register a new company device.</p>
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
              Asset name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Dell Latitude 5440"
              />
            </label>
            <label className="field-label">
              Category
              <select
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {[
                  "Laptop",
                  "Monitor",
                  "Mouse",
                  "Keyboard",
                  "Headset",
                  "Headphones",
                  "Docking Station",
                  "Webcam",
                  "Mobile Phone",
                  "Accessory",
                  "Other",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {(["brand", "model", "serialNumber"] as const).map((k) => (
              <label className="field-label">
                {
                  (
                    {
                      brand: "Brand",
                      model: "Model",
                      serialNumber: "Serial number",
                    } as any
                  )[k]
                }
                <input
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </label>
            ))}
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? "Saving…" : "Add asset"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
export function Applications() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isItSupport = user?.role === "IT_SUPPORT";
  const hideCatalog = ["ADMIN", "IT_SUPPORT"].includes(
    user?.role || "",
  );
  const [searchParams] = useSearchParams();
  const { data: fulfillment } = useQuery({
    queryKey: ["fulfillment"],
    queryFn: () => api.get("/fulfillment").then((r) => r.data),
    enabled: ["ADMIN", "IT_SUPPORT"].includes(user?.role || ""),
  });
  const provision = useMutation({
    mutationFn: (id: string) => api.patch(`/access-requests/${id}/provision`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["fulfillment"] }),
  });
  const { data, isLoading } = useQuery({
    queryKey: ["applications"],
    queryFn: () => api.get("/applications").then((r) => r.data.applications),
    enabled: !hideCatalog,
  });
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  useEffect(() => setSearch(searchParams.get("search") || ""), [searchParams]);
  if (isLoading) return <Loading />;
  const list = (data || []).filter((a: any) =>
    `${a.name} ${a.category} ${a.description}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <>
      {isItSupport ? (
        <PageHeader
          eyebrow="APPLICATIONS"
          title="Access Provisioning Queue"
          description="Provision approved application access requests."
        />
      ) : hideCatalog ? (
        <PageHeader
          eyebrow="APPLICATIONS"
          title="Access Provisioning Queue"
          description="Provision approved application access requests."
        />
      ) : (
        <>
          <PageHeader
            eyebrow="APPLICATION CATALOG"
            title="Applications"
            description="Explore the tools available across your organization."
          />
          <div className="toolbar">
            <SearchBox
              value={search}
              onChange={setSearch}
              placeholder="Search applications…"
            />
            <span className="result-count">{list.length} applications</span>
          </div>
        </>
      )}
      {["ADMIN", "IT_SUPPORT"].includes(user?.role || "") && (
          <section className="panel fulfillment-panel">
            <div className="panel-heading">
              <div>
                <h3>Access provisioning queue</h3>
                <p>Record manual provisioning for approved access requests.</p>
              </div>
            </div>
            {fulfillment?.requests
              ?.filter((r: any) => r.kind === "ACCESS")
              .map((r: any) => (
                <div className="fulfillment-row" key={r._id}>
                  <div>
                    <b>
                      {r.item}
                      {r.accessLevel ? ` · ${r.accessLevel}` : ""}
                    </b>
                    <small>
                      {r.requestNumber} · {r.requester?.name}
                    </small>
                  </div>
                  <Button
                    onClick={() => provision.mutate(r._id)}
                    disabled={provision.isPending}
                  >
                    <CheckCircle2 size={15} /> Mark provisioned
                  </Button>
                </div>
              ))}
            {!fulfillment?.requests?.some((r: any) => r.kind === "ACCESS") && (
              <div className="fulfillment-empty">
                <Empty title="No access requests awaiting provisioning" />
              </div>
            )}
          </section>
      )}
      {!hideCatalog && <div className="application-grid">
        {list.map((a: any, i: number) => (
          <div className="panel app-card" key={a._id}>
            <div className={`app-logo app-logo-${i % 4}`}>
              <AppWindow size={23} />
            </div>
            <span className="app-category">{a.category}</span>
            <h3>{a.name}</h3>
            <p>{a.description}</p>
            <div className="access-levels">
              {a.accessLevels.map((x: string) => (
                <span>{x}</span>
              ))}
            </div>
            <div className="app-card-footer">
              <span>
                <ShieldCheck size={14} /> Managed access
              </span>
              {user?.role === "EMPLOYEE" && (
                <span className="app-request-label">
                  Request via My requests
                </span>
              )}
            </div>
          </div>
        ))}
        {!list.length && (
          <div className="panel">
            <Empty title="No applications found" />
          </div>
        )}
      </div>}
    </>
  );
}

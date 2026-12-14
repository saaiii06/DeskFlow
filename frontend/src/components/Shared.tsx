import { LoaderCircle, Plus, Search, Inbox } from "lucide-react";
import type { ReactNode } from "react";
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        <div className="eyebrow">{eyebrow || "WORKSPACE"}</div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function Button({
  children,
  onClick,
  variant = "primary",
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`btn ${variant}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
export function Status({ value }: { value: string }) {
  const v = value.toLowerCase().replaceAll("_", " ");
  return <span className={`status status-${v.replaceAll(" ", "-")}`}>{v}</span>;
}
export function Loading() {
  return (
    <div className="loading">
      <LoaderCircle className="spin" size={24} /> Loading workspace…
    </div>
  );
}
export function Empty({
  title = "Nothing here yet",
  detail = "When something is available, it will show up here.",
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <div className="empty">
      <div>
        <Inbox size={24} />
      </div>
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder = "Search…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="input-search">
      <Search size={16} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

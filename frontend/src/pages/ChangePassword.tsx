import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { api, messageOf } from "../lib/api";
import { useAuth } from "../context/AuthContext";

export default function ChangePassword() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const toggle = (field: string) =>
    setVisible((current) => ({ ...current, [field]: !current[field] }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("New password confirmation does not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from the current password.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.patch("/auth/change-password", {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      refreshUser(data.user, data.token);
      navigate("/", { replace: true });
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const passwordField = (
    label: string,
    field: "currentPassword" | "newPassword" | "confirmPassword",
    value: string,
    setValue: (value: string) => void,
  ) => (
    <label className="field-label" key={field}>
      {label}
      <div className="password-wrap">
        <input
          required
          minLength={field === "currentPassword" ? 1 : 8}
          type={visible[field] ? "text" : "password"}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <button type="button" onClick={() => toggle(field)} aria-label={`${visible[field] ? "Hide" : "Show"} ${label}`}>
          {visible[field] ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </label>
  );

  return (
    <div className="login-screen">
      <div className="login-right" style={{ margin: "auto" }}>
        <form className="login-card" onSubmit={submit}>
          <div className="eyebrow">ACCOUNT SECURITY</div>
          <h2>Change your password</h2>
          <p className="login-subtitle">
            Your account requires a password change before continuing.
          </p>
          {error && <div className="alert-error">{error}</div>}
          {passwordField("Current password", "currentPassword", currentPassword, setCurrentPassword)}
          {passwordField("New password", "newPassword", newPassword, setNewPassword)}
          {passwordField("Confirm new password", "confirmPassword", confirmPassword, setConfirmPassword)}
          <small>
            New password: at least 8 characters. Confirm it must match.
          </small>
          {newPassword && newPassword.length < 8 && (
            <small style={{ color: "#b42318" }}>Password must be at least 8 characters.</small>
          )}
          <button className="btn primary login-submit" disabled={busy || newPassword.length < 8}>
            {busy ? "Changing password…" : "Change password"}
          </button>
        </form>
      </div>
    </div>
  );
}

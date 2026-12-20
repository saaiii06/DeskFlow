import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { messageOf } from "../lib/api";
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
export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("employee@deskflow.demo"),
    [password, setPassword] = useState("Deskflow@123"),
    [show, setShow] = useState(false),
    [forgotVisible, setForgotVisible] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
      nav("/");
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-screen">
      <div className="login-left">
        <div className="login-brand">
          <div className="brand-mark">
            <BrandMark />
          </div>
          <span>
            deskflow<span className="brand-dot">.</span>
          </span>
        </div>
        <div className="login-hero">
          <div className="eyebrow light">IT SERVICE MANAGEMENT, REIMAGINED</div>
          <h1>
            Make every
            <br />
            <em>request count.</em>
          </h1>
          <p>
            One connected workspace for your people, IT support and the work
            that keeps business moving.
          </p>
          <div className="login-proof">
            <div className="proof-avatars">
              <i>AM</i>
              <i>RS</i>
              <i>PN</i>
              <i>SS</i>
            </div>
            <span>Designed for teams that get things done.</span>
          </div>
        </div>
      </div>
      <div className="login-right">
        <form className="login-card" onSubmit={submit}>
          <div className="welcome-icon">
            <BrandMark />
          </div>
          <div className="eyebrow">WELCOME BACK</div>
          <h2>Sign in to DeskFlow</h2>
          <p className="login-subtitle">
            Enter your credentials to access your workspace.
          </p>
          {error && <div className="alert-error">{error}</div>}
          <label className="field-label">
            Work email
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
            />
          </label>
          <label className="field-label">
            Password
            <div className="password-wrap">
              <input
                required
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                aria-label={show ? "Hide password" : "Show password"}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>
          <div className="login-meta">
            <label>
              <input type="checkbox" defaultChecked /> Remember me
            </label>
            <button
              type="button"
              className="btn ghost"
              onClick={() => setForgotVisible(true)}
            >
              Forgot Password?
            </button>
          </div>
          {forgotVisible && (
            <div className="alert-error" role="status">
              Forgot your password? Please contact your organization's Admin or IT Support team to request a password reset.
            </div>
          )}
          <button className="btn primary login-submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"} <ArrowRight size={17} />
          </button>
          <div className="demo-hint">
            <strong>Demo access</strong>
            <span>
              Use the sample accounts and password <code>Deskflow@123</code>.
            </span>
            <div className="demo-roles">
              <button
                type="button"
                onClick={() => setEmail("admin@deskflow.demo")}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => setEmail("manager@deskflow.demo")}
              >
                Manager
              </button>
              <button
                type="button"
                onClick={() => setEmail("employee@deskflow.demo")}
              >
                Employee
              </button>
              <button
                type="button"
                onClick={() => setEmail("support@deskflow.demo")}
              >
                IT Support
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

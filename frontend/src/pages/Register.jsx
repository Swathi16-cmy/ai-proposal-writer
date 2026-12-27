import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "../components/ThemeToggle";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: "", company_name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register(form);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-side">
        <div className="brand">
          <div className="brand-mark">AP</div>
          <div>
            <div className="brand-name">AI Proposal Writer</div>
            <div className="brand-sub">Draft. Review. Send.</div>
          </div>
        </div>
        <h1>Built for freelancers, studios and sales teams.</h1>
        <p>
          Keep every client's requirements, pricing and timeline in one place, and let AI
          handle the first draft so you can focus on winning the deal.
        </p>
      </div>

      <div className="auth-form-wrap">
        <ThemeToggle className="auth-theme" />
        <form className="auth-form" onSubmit={handleSubmit}>
          <h2>Create your account</h2>
          <p className="subtitle">Start turning requirements into proposals.</p>

          {error && <div className="form-error">{error}</div>}

          <div className="field">
            <label htmlFor="full_name">Full name</label>
            <input id="full_name" required value={form.full_name} onChange={update("full_name")} placeholder="Jordan Reyes" />
          </div>

          <div className="field">
            <label htmlFor="company_name">Company (optional)</label>
            <input id="company_name" value={form.company_name} onChange={update("company_name")} placeholder="Reyes Digital Studio" />
          </div>

          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" required value={form.email} onChange={update("email")} placeholder="you@studio.com" />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" required minLength={8} value={form.password} onChange={update("password")} placeholder="At least 8 characters" />
          </div>

          <button className="btn btn-primary btn-block" type="submit" disabled={submitting} style={{ marginTop: 12 }}>
            {submitting ? "Creating account…" : "Create account"}
          </button>

          <div className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </div>
        </form>
      </div>
    </div>
  );
}

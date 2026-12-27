import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import Icon from "../components/Icon";
import Avatar from "../components/Avatar";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { api } from "../api/client";
import { shortDate } from "../lib/format";

const THEMES = [
  { key: "light", label: "Light", icon: "sun" },
  { key: "dark", label: "Dark", icon: "moon" },
  { key: "system", label: "System", icon: "monitor" },
];

export default function Settings() {
  const { user, updateUser, logout } = useAuth();
  const { mode, setMode } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const [profile, setProfile] = useState({ full_name: user?.full_name || "", company_name: user?.company_name || "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [exporting, setExporting] = useState(false);

  const profileDirty = profile.full_name !== (user?.full_name || "") || profile.company_name !== (user?.company_name || "");

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await api.updateProfile({ full_name: profile.full_name, company_name: profile.company_name });
      updateUser(updated);
      setProfile({ full_name: updated.full_name, company_name: updated.company_name || "" });
      toast("Profile updated");
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwError("");
    if (pw.next !== pw.confirm) return setPwError("The new passwords do not match.");
    setSavingPw(true);
    try {
      await api.changePassword({ current_password: pw.current, new_password: pw.next });
      setPw({ current: "", next: "", confirm: "" });
      toast("Password changed");
    } catch (err) {
      setPwError(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const list = await api.listProposals();
      const full = await Promise.all(list.map((p) => api.getProposal(p.id)));
      const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), proposals: full }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "proposals-export.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast(`Exported ${full.length} proposal${full.length === 1 ? "" : "s"}`);
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Layout>
      <PageHeader eyebrow="Settings" title="Profile & settings" subtitle="Manage your account, appearance and data." />

      <div className="settings-grid">
        <section className="card">
          <div className="card-head"><h3>Profile</h3></div>
          <div className="profile-row">
            <Avatar name={profile.full_name || user?.full_name} size={56} />
            <div>
              <div className="row-title">{user?.full_name}</div>
              <div className="row-sub">{user?.email} · member since {shortDate(user?.created_at)}</div>
            </div>
          </div>
          <form onSubmit={saveProfile}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="s_name">Full name</label>
                <input id="s_name" required minLength={2} value={profile.full_name} onChange={(e) => setProfile((p) => ({ ...p, full_name: e.target.value }))} />
              </div>
              <div className="field">
                <label htmlFor="s_company">Company</label>
                <input id="s_company" value={profile.company_name} onChange={(e) => setProfile((p) => ({ ...p, company_name: e.target.value }))} placeholder="Optional" />
              </div>
              <div className="field full">
                <label htmlFor="s_email">Email</label>
                <input id="s_email" value={user?.email || ""} disabled />
                <span className="field-hint">Email can't be changed here.</span>
              </div>
            </div>
            <div className="form-actions">
              <button className="btn btn-primary" type="submit" disabled={savingProfile || !profileDirty}>{savingProfile ? "Saving…" : "Save profile"}</button>
            </div>
          </form>
        </section>

        <section className="card">
          <div className="card-head"><h3>Appearance</h3></div>
          <p className="muted small">Choose how the app looks. “System” follows your device setting.</p>
          <div className="theme-options" role="radiogroup" aria-label="Theme">
            {THEMES.map((t) => (
              <button key={t.key} role="radio" aria-checked={mode === t.key} className={`theme-opt${mode === t.key ? " on" : ""}`} onClick={() => setMode(t.key)}>
                <span className={`theme-preview tp-${t.key}`}>
                  <i /><i /><i />
                </span>
                <span className="theme-opt-label"><Icon name={t.icon} size={15} /> {t.label}</span>
                {mode === t.key && <span className="theme-check"><Icon name="check" size={14} /></span>}
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="card-head"><h3>Change password</h3></div>
          <form onSubmit={savePassword}>
            {pwError && <div className="form-error">{pwError}</div>}
            <div className="field"><label htmlFor="pw_cur">Current password</label><input id="pw_cur" type="password" required autoComplete="current-password" value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} /></div>
            <div className="field"><label htmlFor="pw_new">New password</label><input id="pw_new" type="password" required minLength={8} autoComplete="new-password" value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} placeholder="At least 8 characters" /></div>
            <div className="field"><label htmlFor="pw_conf">Confirm new password</label><input id="pw_conf" type="password" required minLength={8} autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} /></div>
            <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={savingPw}>{savingPw ? "Updating…" : "Update password"}</button></div>
          </form>
        </section>

        <section className="card">
          <div className="card-head"><h3>Data &amp; session</h3></div>
          <div className="setting-row">
            <div><strong>Export all proposals</strong><p className="muted small">Download every proposal, with its content, as a JSON file.</p></div>
            <button className="btn btn-secondary btn-sm" onClick={exportData} disabled={exporting}><Icon name="download" size={15} /> {exporting ? "Exporting…" : "Export"}</button>
          </div>
          <div className="setting-row">
            <div><strong>Sign out</strong><p className="muted small">End your session on this device.</p></div>
            <button className="btn btn-danger btn-sm" onClick={() => { logout(); navigate("/login"); }}><Icon name="logout" size={15} /> Sign out</button>
          </div>
        </section>
      </div>
    </Layout>
  );
}

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useSearchParams, useNavigate, Link } from "react-router-dom";
import { api } from "../api/client";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import StatusStamp from "../components/StatusStamp";
import ConfirmDialog from "../components/ConfirmDialog";
import Icon from "../components/Icon";
import { useToast } from "../context/ToastContext";
import { currency, shortDate, relativeTime } from "../lib/format";
import { clientKey } from "../lib/clients";

export const SECTION_ORDER = [
  ["executive_summary", "Executive Summary"],
  ["requirements_summary", "Requirements Summary"],
  ["proposed_solution", "Proposed Solution"],
  ["scope", "Scope"],
  ["deliverables", "Deliverables"],
  ["technology_stack", "Technology Stack"],
  ["timeline", "Timeline"],
  ["pricing", "Pricing"],
  ["assumptions", "Assumptions"],
  ["next_steps", "Next Steps"],
];

const SOURCE_LABEL = { ai: "AI draft", template: "Template draft", edit: "Manual edit" };

const TABS = [
  { key: "document", label: "Document", icon: "file" },
  { key: "details", label: "Details", icon: "edit" },
  { key: "history", label: "History", icon: "history" },
];

function plainText(proposal, content) {
  const parts = [proposal.project_title, `Prepared for ${proposal.client_name}${proposal.client_company ? ` (${proposal.client_company})` : ""}`, ""];
  SECTION_ORDER.forEach(([k, label]) => {
    if (content?.[k]) parts.push(label.toUpperCase(), content[k], "");
  });
  return parts.join("\n");
}

export default function ProposalWorkspace() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [proposal, setProposal] = useState(null);
  const [content, setContent] = useState(null);
  const [versions, setVersions] = useState([]);
  const [selectedVersion, setSelectedVersion] = useState(null);
  const [tone, setTone] = useState("professional");
  const [length, setLength] = useState("standard");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [details, setDetails] = useState(null);
  const [savingDetails, setSavingDetails] = useState(false);
  const [confirm, setConfirm] = useState(null); // "delete" | "regenerate" | null
  const [busy, setBusy] = useState(false);
  // React.StrictMode runs effects twice in dev, which would auto-generate (and bill) twice.
  const autoGenStarted = useRef(false);

  const tab = TABS.some((t) => t.key === searchParams.get("tab")) ? searchParams.get("tab") : "document";
  const setTab = (key) => {
    const next = new URLSearchParams(searchParams);
    next.delete("autogenerate");
    if (key === "document") next.delete("tab");
    else next.set("tab", key);
    setSearchParams(next, { replace: true });
  };

  const loadVersions = useCallback(async () => {
    try {
      const v = await api.listVersions(id);
      setVersions(v.slice().reverse());
      // Keep the warning visible after a reload while the latest version is still template-generated.
      if (v.length && v[v.length - 1].source === "template") {
        setNotice((prev) => prev || "This draft was built from a generic template, not AI. Review it carefully, or try Regenerate.");
      }
    } catch {
      /* non-fatal */
    }
  }, [id]);

  const resetDetails = (p) =>
    setDetails({
      client_name: p.client_name || "",
      client_company: p.client_company || "",
      client_email: p.client_email || "",
      project_title: p.project_title || "",
      requirements: p.requirements || "",
      budget: p.budget ?? "",
      timeline_weeks: p.timeline_weeks ?? "",
      technology_preferences: p.technology_preferences || "",
    });

  const runGenerate = async (toneOverride, lengthOverride) => {
    setGenerating(true);
    setError("");
    setNotice("");
    try {
      const updated = await api.generateProposal(id, {
        tone: toneOverride || tone,
        length: lengthOverride || length,
        regenerate: true,
      });
      setProposal(updated);
      setContent(updated.current_content);
      setNotice(updated.generation_notice || "");
      setDirty(false);
      await loadVersions();
      toast("Draft generated");
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = await api.getProposal(id);
      setProposal(p);
      setContent(p.current_content);
      setTone(p.tone);
      setLength(p.length);
      resetDetails(p);
      await loadVersions();

      if (!p.current_content && searchParams.get("autogenerate") && !autoGenStarted.current) {
        autoGenStarted.current = true;
        await runGenerate(p.tone, p.length);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    setSelectedVersion(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // warn before closing the tab with unsaved edits
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const handleSectionChange = (key, value) => {
    setContent((c) => ({ ...c, [key]: value }));
    setDirty(true);
  };

  const handleSaveEdits = async () => {
    setSaving(true);
    setError("");
    try {
      const updated = await api.saveProposalContent(id, content);
      setProposal(updated);
      setContent(updated.current_content);
      setDirty(false);
      await loadVersions();
      toast("Edits saved as a new version");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    try {
      const updated = await api.approveProposal(id);
      setProposal(updated);
      toast("Proposal approved");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    setError("");
    try {
      const { blob, filename } = await api.downloadPdf(id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast("PDF downloaded");
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainText(proposal, content));
      toast("Proposal text copied to clipboard");
    } catch {
      toast("Could not access the clipboard", "error");
    }
  };

  const handleDuplicate = async () => {
    try {
      const copy = await api.duplicateProposal(id);
      toast("Proposal duplicated");
      navigate(`/proposals/${copy.id}`);
    } catch (err) {
      toast(err.message, "error");
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await api.deleteProposal(id);
      toast("Proposal deleted");
      navigate("/proposals");
    } catch (err) {
      toast(err.message, "error");
      setBusy(false);
    }
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    setSavingDetails(true);
    setError("");
    try {
      const updated = await api.updateProposal(id, {
        client_name: details.client_name,
        client_company: details.client_company || null,
        client_email: details.client_email || null,
        project_title: details.project_title,
        requirements: details.requirements,
        budget: details.budget === "" ? null : Number(details.budget),
        timeline_weeks: details.timeline_weeks === "" ? null : Number(details.timeline_weeks),
        technology_preferences: details.technology_preferences || null,
      });
      setProposal((p) => ({ ...p, ...updated, generation_notice: null }));
      resetDetails(updated);
      toast("Details saved. Regenerate the draft if you want it to reflect the changes.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingDetails(false);
    }
  };

  const handleRestore = async (v) => {
    setSaving(true);
    try {
      const updated = await api.saveProposalContent(id, v.content);
      setProposal(updated);
      setContent(updated.current_content);
      setDirty(false);
      setSelectedVersion(null);
      await loadVersions();
      setTab("document");
      toast(`Restored v${v.version_number} as a new version`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const onGenerateClick = () => {
    if (content && (dirty || proposal.status === "approved")) setConfirm("regenerate");
    else runGenerate();
  };

  if (loading) {
    return (
      <Layout>
        <div className="loading-block"><div className="spinner" /> Loading proposal…</div>
      </Layout>
    );
  }

  if (!proposal) {
    return (
      <Layout>
        <div className="empty-state">
          <div className="empty-icon"><Icon name="alert" size={26} /></div>
          <h3>Proposal not found</h3>
          <p>{error || "It may have been deleted."}</p>
          <Link className="btn btn-primary" to="/proposals">Back to proposals</Link>
        </div>
      </Layout>
    );
  }

  const setD = (f) => (e) => setDetails((d) => ({ ...d, [f]: e.target.value }));
  const detailsDirty =
    details &&
    JSON.stringify(details) !==
      JSON.stringify({
        client_name: proposal.client_name || "",
        client_company: proposal.client_company || "",
        client_email: proposal.client_email || "",
        project_title: proposal.project_title || "",
        requirements: proposal.requirements || "",
        budget: proposal.budget ?? "",
        timeline_weeks: proposal.timeline_weeks ?? "",
        technology_preferences: proposal.technology_preferences || "",
      });

  return (
    <Layout>
      <PageHeader
        back={{ to: "/proposals", label: "All proposals" }}
        eyebrow="Proposal"
        title={proposal.project_title}
        subtitle={
          <>
            For <Link className="inline-link" to={`/clients/${encodeURIComponent(clientKey(proposal))}`}>{proposal.client_company || proposal.client_name}</Link>
            {" · "}updated {relativeTime(proposal.updated_at)}
          </>
        }
        actions={
          <>
            <button className="btn btn-secondary btn-sm" onClick={handleDuplicate}><Icon name="copy" size={15} /> Duplicate</button>
            <button className="btn btn-danger btn-sm" onClick={() => setConfirm("delete")}><Icon name="trash" size={15} /> Delete</button>
          </>
        }
      />

      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="form-warning" role="status"><Icon name="alert" size={16} /> {notice}</div>}

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} className={`tab${tab === t.key ? " on" : ""}`} onClick={() => setTab(t.key)}>
            <Icon name={t.icon} size={15} /> {t.label}
            {t.key === "history" && <span className="tab-count">{versions.length}</span>}
          </button>
        ))}
      </div>

      <div className="workspace-layout">
        <div className="ws-main">
          {tab === "document" && (
            <>
              <div className="workspace-toolbar">
                <select className="toolbar-select" value={tone} onChange={(e) => setTone(e.target.value)} aria-label="Tone">
                  <option value="professional">Professional tone</option>
                  <option value="friendly">Friendly tone</option>
                  <option value="formal">Formal tone</option>
                  <option value="persuasive">Persuasive tone</option>
                </select>
                <select className="toolbar-select" value={length} onChange={(e) => setLength(e.target.value)} aria-label="Length">
                  <option value="short">Short length</option>
                  <option value="standard">Standard length</option>
                  <option value="detailed">Detailed length</option>
                </select>
                <button className="btn btn-secondary btn-sm" onClick={onGenerateClick} disabled={generating}>
                  <Icon name="sparkles" size={15} /> {generating ? "Generating…" : content ? "Regenerate with AI" : "Generate with AI"}
                </button>
                {dirty && (
                  <button className="btn btn-primary btn-sm" onClick={handleSaveEdits} disabled={saving}>
                    {saving ? "Saving…" : "Save edits"}
                  </button>
                )}
                {dirty && <span className="unsaved"><span className="dot dot-warn" /> Unsaved changes</span>}
              </div>

              <div className="card doc-card">
                <div className="doc-header">
                  <div>
                    <div className="doc-title">{proposal.project_title}</div>
                    <div className="doc-meta">Prepared for {proposal.client_name}{proposal.client_company ? ` · ${proposal.client_company}` : ""}</div>
                  </div>
                  <StatusStamp status={proposal.status} large />
                </div>

                {!content && !generating && (
                  <div className="empty-state">
                    <div className="empty-icon"><Icon name="sparkles" size={26} /></div>
                    <h3>No draft yet</h3>
                    <p>Click "Generate with AI" to turn the requirements into a structured proposal.</p>
                  </div>
                )}

                {generating && !content && <div className="loading-block"><div className="spinner" /> Drafting your proposal…</div>}

                {content &&
                  SECTION_ORDER.map(([key, label], i) => (
                    <div className="doc-section" key={key} id={`sec-${key}`}>
                      <h4><span className="sec-num">{String(i + 1).padStart(2, "0")}</span> {label}</h4>
                      <textarea
                        value={content[key] || ""}
                        onChange={(e) => handleSectionChange(key, e.target.value)}
                        rows={key === "requirements_summary" || key === "deliverables" || key === "assumptions" ? 5 : 4}
                        aria-label={label}
                      />
                    </div>
                  ))}

                {content && (
                  <div className="doc-actions">
                    <button className="btn btn-primary" onClick={handleApprove} disabled={proposal.status === "approved" || dirty}
                      title={dirty ? "Save your edits first" : ""}>
                      <Icon name="check-circle" size={16} /> {proposal.status === "approved" ? "Approved" : "Mark as Approved"}
                    </button>
                    <button className="btn btn-secondary" onClick={handleDownload} disabled={downloading || dirty} title={dirty ? "Save your edits first" : ""}>
                      <Icon name="download" size={16} /> {downloading ? "Preparing PDF…" : "Download PDF"}
                    </button>
                    <button className="btn btn-secondary" onClick={handleCopy}>
                      <Icon name="copy" size={16} /> Copy text
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "details" && details && (
            <form className="card" onSubmit={handleSaveDetails}>
              <h3>Client &amp; project details</h3>
              <p className="muted small" style={{ marginBottom: 16 }}>These are the facts the AI works from. Editing them does not change the draft until you regenerate it.</p>
              <div className="form-grid">
                <div className="field"><label htmlFor="d_client_name">Client name *</label><input id="d_client_name" required value={details.client_name} onChange={setD("client_name")} /></div>
                <div className="field"><label htmlFor="d_client_company">Client company</label><input id="d_client_company" value={details.client_company} onChange={setD("client_company")} /></div>
                <div className="field"><label htmlFor="d_client_email">Client email</label><input id="d_client_email" type="email" value={details.client_email} onChange={setD("client_email")} /></div>
                <div className="field"><label htmlFor="d_project_title">Project title *</label><input id="d_project_title" required value={details.project_title} onChange={setD("project_title")} /></div>
                <div className="field full"><label htmlFor="d_requirements">Requirements *</label><textarea id="d_requirements" required minLength={10} value={details.requirements} onChange={setD("requirements")} /></div>
                <div className="field"><label htmlFor="d_budget">Budget (USD)</label><input id="d_budget" type="number" min="0" step="1" value={details.budget} onChange={setD("budget")} /></div>
                <div className="field"><label htmlFor="d_timeline">Timeline (weeks)</label><input id="d_timeline" type="number" min="1" step="1" value={details.timeline_weeks} onChange={setD("timeline_weeks")} /></div>
                <div className="field full"><label htmlFor="d_tech">Technology preferences</label><input id="d_tech" value={details.technology_preferences} onChange={setD("technology_preferences")} /></div>
              </div>
              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={savingDetails || !detailsDirty}>{savingDetails ? "Saving…" : "Save details"}</button>
                <button className="btn btn-secondary" type="button" disabled={!detailsDirty} onClick={() => resetDetails(proposal)}>Reset</button>
                <button className="btn btn-ghost" type="button" onClick={() => { setTab("document"); }}>Go to document</button>
              </div>
            </form>
          )}

          {tab === "history" && (
            <div className="card">
              <h3>Version history</h3>
              <p className="muted small" style={{ marginBottom: 12 }}>Every AI generation and manual save is kept. Select a version to preview it, then restore it if you want it back.</p>
              {versions.length === 0 ? (
                <p className="muted">No versions yet. Generate a draft to create the first one.</p>
              ) : (
                <div className="history-layout">
                  <ul className="version-list">
                    {versions.map((v) => (
                      <li key={v.id}>
                        <button className={`version-row${selectedVersion?.id === v.id ? " on" : ""}`} onClick={() => setSelectedVersion(v)}>
                          <span className="version-num">v{v.version_number}</span>
                          <span className="version-info">
                            <strong>{SOURCE_LABEL[v.source] || v.source}</strong>
                            <small>{shortDate(v.created_at)} · {relativeTime(v.created_at)}</small>
                          </span>
                          {v === versions[0] && <span className="pill">Current</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="version-preview">
                    {!selectedVersion ? (
                      <div className="mini-empty"><Icon name="eye" size={26} /><p>Select a version to preview it.</p></div>
                    ) : (
                      <>
                        <div className="version-preview-head">
                          <div>
                            <strong>v{selectedVersion.version_number} · {SOURCE_LABEL[selectedVersion.source] || selectedVersion.source}</strong>
                            <div className="muted small">{shortDate(selectedVersion.created_at)}</div>
                          </div>
                          {selectedVersion !== versions[0] && (
                            <button className="btn btn-primary btn-sm" onClick={() => handleRestore(selectedVersion)} disabled={saving}>
                              <Icon name="restore" size={15} /> Restore this version
                            </button>
                          )}
                        </div>
                        {SECTION_ORDER.map(([k, label]) => selectedVersion.content[k] && (
                          <div className="preview-section" key={k}>
                            <h4>{label}</h4>
                            <p>{selectedVersion.content[k]}</p>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <aside className="side-panel">
          <div className="card">
            <h3>Client &amp; project facts</h3>
            <div className="summary-row"><span>Client</span><span>{proposal.client_name}</span></div>
            <div className="summary-row"><span>Company</span><span>{proposal.client_company || "—"}</span></div>
            <div className="summary-row">
              <span>Email</span>
              <span>{proposal.client_email ? <a className="inline-link" href={`mailto:${proposal.client_email}`}>{proposal.client_email}</a> : "—"}</span>
            </div>
            <div className="summary-row"><span>Budget</span><span>{currency(proposal.budget, "Not set")}</span></div>
            <div className="summary-row"><span>Timeline</span><span>{proposal.timeline_weeks ? `${proposal.timeline_weeks} weeks` : "Not set"}</span></div>
            <div className="summary-row"><span>Tech</span><span>{proposal.technology_preferences || "—"}</span></div>
            <div className="summary-row"><span>Created</span><span>{shortDate(proposal.created_at)}</span></div>
            <button className="btn btn-secondary btn-sm btn-block" style={{ marginTop: 12 }} onClick={() => setTab("details")}>
              <Icon name="edit" size={14} /> Edit details
            </button>
          </div>

          {content && tab === "document" && (
            <div className="card">
              <h3>Outline</h3>
              <ul className="outline">
                {SECTION_ORDER.map(([k, label], i) => (
                  <li key={k}>
                    <a href={`#sec-${k}`} onClick={(e) => { e.preventDefault(); document.getElementById(`sec-${k}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
                      <span className="sec-num">{String(i + 1).padStart(2, "0")}</span> {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card">
            <h3>Recent versions</h3>
            {versions.length === 0 ? (
              <p className="muted small">No versions yet.</p>
            ) : (
              <>
                {versions.slice(0, 4).map((v) => (
                  <div className="version-item" key={v.id}>
                    <span>v{v.version_number} · {SOURCE_LABEL[v.source] || v.source}</span>
                    <span className="version-tag">{shortDate(v.created_at)}</span>
                  </div>
                ))}
                <button className="link-more" style={{ marginTop: 8 }} onClick={() => setTab("history")}>
                  Open full history <Icon name="arrow-right" size={14} />
                </button>
              </>
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirm === "delete"}
        danger
        busy={busy}
        title="Delete this proposal?"
        message="The proposal and its version history will be permanently removed. This cannot be undone."
        confirmLabel="Delete proposal"
        onConfirm={handleDelete}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === "regenerate"}
        title="Regenerate this draft?"
        message={dirty
          ? "You have unsaved edits that will be replaced by a new AI draft. Your previous saved versions stay in history."
          : "This proposal is approved. Regenerating creates a new draft that will need to be approved again."}
        confirmLabel="Regenerate"
        onConfirm={() => { setConfirm(null); runGenerate(); }}
        onCancel={() => setConfirm(null)}
      />
    </Layout>
  );
}

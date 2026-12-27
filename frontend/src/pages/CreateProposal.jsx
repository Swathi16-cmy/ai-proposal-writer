import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import Icon from "../components/Icon";
import { TEMPLATES, getTemplate } from "../lib/templates";
import { currency } from "../lib/format";

const blank = {
  client_name: "",
  client_company: "",
  client_email: "",
  project_title: "",
  requirements: "",
  budget: "",
  timeline_weeks: "",
  technology_preferences: "",
  tone: "professional",
  length: "standard",
};

const fromTemplate = (t) => ({
  project_title: t.project_title,
  requirements: t.requirements,
  timeline_weeks: String(t.timeline_weeks),
  technology_preferences: t.technology_preferences,
  tone: t.tone,
  length: t.length,
});

export default function CreateProposal() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialTemplate = getTemplate(params.get("template"));

  const [templateId, setTemplateId] = useState(initialTemplate ? initialTemplate.id : "");
  const [form, setForm] = useState(() => ({
    ...blank,
    ...(initialTemplate ? fromTemplate(initialTemplate) : {}),
    client_name: params.get("client_name") || "",
    client_company: params.get("client_company") || "",
    client_email: params.get("client_email") || "",
  }));
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const applyTemplate = (t) => {
    if (templateId === t.id) {
      setTemplateId("");
      return;
    }
    setTemplateId(t.id);
    setForm((f) => ({ ...f, ...fromTemplate(t) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        client_company: form.client_company || null,
        client_email: form.client_email || null,
        technology_preferences: form.technology_preferences || null,
        budget: form.budget ? Number(form.budget) : null,
        timeline_weeks: form.timeline_weeks ? Number(form.timeline_weeks) : null,
      };
      const proposal = await api.createProposal(payload);
      navigate(`/proposals/${proposal.id}?autogenerate=1`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  const reqCount = form.requirements.split("\n").filter((l) => l.trim()).length;

  return (
    <Layout>
      <PageHeader
        back={{ to: "/proposals", label: "All proposals" }}
        eyebrow="New Proposal"
        title="Create a proposal"
        subtitle="Enter what the client told you. Facts like price and timeline are only ever taken from what you write here — AI never invents them."
      />

      <div className="create-layout">
        <div className="card">
          {error && <div className="form-error">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-section-title">Client</div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="client_name">Client name *</label>
                <input id="client_name" required value={form.client_name} onChange={update("client_name")} placeholder="Amelia Chen" />
              </div>
              <div className="field">
                <label htmlFor="client_company">Client company</label>
                <input id="client_company" value={form.client_company} onChange={update("client_company")} placeholder="Northwind Retail" />
              </div>
              <div className="field full">
                <label htmlFor="client_email">Client email</label>
                <input id="client_email" type="email" value={form.client_email} onChange={update("client_email")} placeholder="amelia@northwind.com" />
              </div>
            </div>

            <div className="form-section-title">Project</div>
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="project_title">Project title *</label>
                <input id="project_title" required value={form.project_title} onChange={update("project_title")} placeholder="E-commerce Website Rebuild" />
              </div>
              <div className="field full">
                <label htmlFor="requirements">Requirements * <span className="label-note">{reqCount} line{reqCount === 1 ? "" : "s"}</span></label>
                <textarea
                  id="requirements" required minLength={10} value={form.requirements} onChange={update("requirements")}
                  placeholder="e.g. Online store with user authentication, product catalog, payments, and an admin panel to manage orders and inventory."
                />
                <span className="field-hint">One requirement per line works well — it becomes a clean bullet list in the proposal.</span>
              </div>
              <div className="field">
                <label htmlFor="budget">Budget (USD)</label>
                <input id="budget" type="number" min="0" step="1" value={form.budget} onChange={update("budget")} placeholder="12000" />
                <span className="field-hint">Leave blank if not yet decided — AI won't invent a number.</span>
              </div>
              <div className="field">
                <label htmlFor="timeline_weeks">Timeline (weeks)</label>
                <input id="timeline_weeks" type="number" min="1" step="1" value={form.timeline_weeks} onChange={update("timeline_weeks")} placeholder="8" />
              </div>
              <div className="field full">
                <label htmlFor="technology_preferences">Technology preferences</label>
                <input id="technology_preferences" value={form.technology_preferences} onChange={update("technology_preferences")} placeholder="React, FastAPI, PostgreSQL, Stripe" />
              </div>
            </div>

            <div className="form-section-title">Writing style</div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="tone">Tone</label>
                <select id="tone" value={form.tone} onChange={update("tone")}>
                  <option value="professional">Professional</option>
                  <option value="friendly">Friendly</option>
                  <option value="formal">Formal</option>
                  <option value="persuasive">Persuasive</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="length">Length</label>
                <select id="length" value={form.length} onChange={update("length")}>
                  <option value="short">Short</option>
                  <option value="standard">Standard</option>
                  <option value="detailed">Detailed</option>
                </select>
              </div>
            </div>

            <div className="form-actions">
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                <Icon name="sparkles" size={16} /> {submitting ? "Saving…" : "Save and Generate with AI"}
              </button>
              <button className="btn btn-secondary" type="button" onClick={() => navigate("/proposals")}>Cancel</button>
            </div>
          </form>
        </div>

        <aside className="side-panel">
          <div className="card">
            <h3>Start from a template</h3>
            <p className="muted small">Pre-fills the project, requirements and tech. You can change anything.</p>
            <div className="tpl-pick">
              {TEMPLATES.map((t) => (
                <button key={t.id} type="button" className={`tpl-pick-item${templateId === t.id ? " on" : ""}`} onClick={() => applyTemplate(t)}>
                  <span className="tpl-pick-icon"><Icon name={t.icon} size={16} /></span>
                  <span className="tpl-pick-text">
                    <strong>{t.name}</strong>
                    <small>{t.blurb}</small>
                  </span>
                  {templateId === t.id && <Icon name="check" size={16} />}
                </button>
              ))}
            </div>
            <Link to="/templates" className="link-more" style={{ marginTop: 10 }}>Browse all templates <Icon name="arrow-right" size={14} /></Link>
          </div>

          <div className="card">
            <h3>Summary</h3>
            <div className="summary-row"><span>Client</span><span>{form.client_name || "—"}</span></div>
            <div className="summary-row"><span>Budget</span><span>{form.budget ? currency(form.budget) : "Not set"}</span></div>
            <div className="summary-row"><span>Timeline</span><span>{form.timeline_weeks ? `${form.timeline_weeks} weeks` : "Not set"}</span></div>
            <div className="summary-row"><span>Tone</span><span style={{ textTransform: "capitalize" }}>{form.tone}</span></div>
            <div className="summary-row"><span>Length</span><span style={{ textTransform: "capitalize" }}>{form.length}</span></div>
          </div>
        </aside>
      </div>
    </Layout>
  );
}

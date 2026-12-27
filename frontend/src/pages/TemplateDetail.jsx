import React from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import Icon from "../components/Icon";
import { getTemplate, TEMPLATES } from "../lib/templates";

export default function TemplateDetail() {
  const { id } = useParams();
  const t = getTemplate(id);

  if (!t) {
    return (
      <Layout>
        <div className="empty-state">
          <div className="empty-icon"><Icon name="template" size={26} /></div>
          <h3>Template not found</h3>
          <Link className="btn btn-primary" to="/templates">Back to templates</Link>
        </div>
      </Layout>
    );
  }

  const others = TEMPLATES.filter((x) => x.id !== t.id).slice(0, 4);

  return (
    <Layout>
      <PageHeader
        back={{ to: "/templates", label: "All templates" }}
        eyebrow={`${t.category} template`}
        title={t.name}
        subtitle={t.description}
        actions={<Link to={`/proposals/new?template=${t.id}`} className="btn btn-primary"><Icon name="sparkles" size={16} /> Use this template</Link>}
      />

      <div className="workspace-layout">
        <div className="ws-main">
          <section className="card">
            <h3>Requirements it pre-fills</h3>
            <ul className="check-list">
              {t.requirements.split("\n").map((r) => (
                <li key={r}><Icon name="check-circle" size={17} /> {r}</li>
              ))}
            </ul>
          </section>
          <section className="card" style={{ marginTop: 18 }}>
            <h3>Tips before you send</h3>
            <ul className="check-list tips">
              {t.tips.map((r) => (
                <li key={r}><Icon name="info" size={17} /> {r}</li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="side-panel">
          <div className="card">
            <h3>Template defaults</h3>
            <div className="summary-row"><span>Project title</span><span>{t.project_title}</span></div>
            <div className="summary-row"><span>Timeline</span><span>{t.timeline_weeks} weeks</span></div>
            <div className="summary-row"><span>Tech</span><span>{t.technology_preferences}</span></div>
            <div className="summary-row"><span>Tone</span><span style={{ textTransform: "capitalize" }}>{t.tone}</span></div>
            <div className="summary-row"><span>Length</span><span style={{ textTransform: "capitalize" }}>{t.length}</span></div>
            <p className="muted small" style={{ marginTop: 10 }}>Budget is left blank on purpose — the app never invents a price.</p>
          </div>
          <div className="card">
            <h3>Other templates</h3>
            <ul className="plain-list">
              {others.map((o) => (
                <li key={o.id}>
                  <Link to={`/templates/${o.id}`} className="plain-link"><Icon name={o.icon} size={16} /> {o.name} <Icon name="chevron-right" size={14} className="push" /></Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </Layout>
  );
}

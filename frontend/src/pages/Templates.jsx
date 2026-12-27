import React from "react";
import { Link, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import Icon from "../components/Icon";
import { TEMPLATES } from "../lib/templates";

export default function Templates() {
  const navigate = useNavigate();
  return (
    <Layout>
      <PageHeader
        eyebrow="Library"
        title="Proposal templates"
        subtitle="Start faster with a ready-made brief. Click a template to see what it includes, then use it to pre-fill a new proposal."
      />
      <div className="card-grid">
        {TEMPLATES.map((t) => (
          <div key={t.id} className="tpl-card" tabIndex={0} role="link" onClick={() => navigate(`/templates/${t.id}`)} onKeyDown={(e) => e.key === "Enter" && navigate(`/templates/${t.id}`)}>
            <div className="tpl-icon"><Icon name={t.icon} size={22} /></div>
            <span className="pill">{t.category}</span>
            <h3>{t.name}</h3>
            <p className="muted">{t.blurb}</p>
            <div className="tpl-foot">
              <span><Icon name="clock" size={13} /> ~{t.timeline_weeks} weeks</span>
              <Link to={`/proposals/new?template=${t.id}`} className="btn btn-secondary btn-sm" onClick={(e) => e.stopPropagation()}>Use template</Link>
            </div>
          </div>
        ))}
        <div className="tpl-card tpl-blank" tabIndex={0} role="link" onClick={() => navigate("/proposals/new")} onKeyDown={(e) => e.key === "Enter" && navigate("/proposals/new")}>
          <div className="tpl-icon"><Icon name="plus" size={22} /></div>
          <h3>Start from scratch</h3>
          <p className="muted">Nothing fits? Enter your own client and project details.</p>
        </div>
      </div>
    </Layout>
  );
}

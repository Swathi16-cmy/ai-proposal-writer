import React, { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import ProposalTable from "../components/ProposalTable";
import StatusStamp from "../components/StatusStamp";
import Icon from "../components/Icon";
import { StackBar } from "../components/Charts";
import { useAuth } from "../context/AuthContext";
import useProposals from "../hooks/useProposals";
import { currency, greeting, relativeTime, STATUSES, STATUS_META } from "../lib/format";
import { groupClients } from "../lib/clients";

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { proposals, loading, error } = useProposals();

  const s = useMemo(() => {
    const by = (st) => proposals.filter((p) => p.status === st);
    const sum = (arr) => arr.reduce((t, p) => t + Number(p.budget || 0), 0);
    return {
      total: proposals.length,
      draft: by("draft").length,
      review: by("generated").length + by("edited").length,
      approved: by("approved").length,
      pipeline: sum(proposals),
      approvedValue: sum(by("approved")),
      clients: groupClients(proposals).length,
      counts: Object.fromEntries(STATUSES.map((st) => [st, by(st).length])),
    };
  }, [proposals]);

  const attention = proposals.filter((p) => p.status !== "approved").slice(0, 4);
  const recent = proposals.slice(0, 5);
  const first = (user?.full_name || "").split(" ")[0];

  const cards = [
    { label: "Total proposals", value: s.total, icon: "file", to: "/proposals", hint: `${s.clients} client${s.clients === 1 ? "" : "s"}` },
    { label: "In draft", value: s.draft, icon: "edit", to: "/proposals?status=draft", hint: "Waiting to be generated" },
    { label: "AI generated / edited", value: s.review, icon: "sparkles", to: "/proposals?status=review", hint: "Waiting for your review", accent: true },
    { label: "Approved", value: s.approved, icon: "check-circle", to: "/proposals?status=approved", hint: "Ready to send" },
    { label: "Pipeline value", value: currency(s.pipeline), icon: "dollar", to: "/analytics", hint: `${currency(s.approvedValue)} approved` },
  ];

  return (
    <Layout>
      <PageHeader
        eyebrow="Dashboard"
        title={`${greeting()}${first ? `, ${first}` : ""}`}
        subtitle="Every lead you've responded to, in one place — with status at a glance."
        actions={
          <Link to="/proposals/new" className="btn btn-primary"><Icon name="plus" size={16} /> Create Proposal</Link>
        }
      />

      {error && <div className="form-error">{error}</div>}

      <div className="stat-grid">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className={`stat-card${c.accent ? " stat-accent" : ""}`}>
            <div className="stat-top">
              <span className="stat-label">{c.label}</span>
              <span className="stat-icon"><Icon name={c.icon} size={16} /></span>
            </div>
            <div className="stat-value">{loading ? "–" : c.value}</div>
            <div className="stat-hint">{c.hint}</div>
          </Link>
        ))}
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h3>Pipeline by status</h3>
            <Link to="/analytics" className="link-more">Analytics <Icon name="arrow-right" size={14} /></Link>
          </div>
          <StackBar
            segments={STATUSES.map((k) => ({ key: k, label: STATUS_META[k].label, value: s.counts[k], color: STATUS_META[k].color }))}
            onSelect={(k) => navigate(`/proposals?status=${k}`)}
          />
          <ul className="legend">
            {STATUSES.map((k) => (
              <li key={k}>
                <Link to={`/proposals?status=${k}`} className="legend-row">
                  <span className="dot" style={{ background: STATUS_META[k].color }} />
                  <span className="legend-name">{STATUS_META[k].label}</span>
                  <span className="legend-hint">{STATUS_META[k].hint}</span>
                  <span className="legend-count">{s.counts[k]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <div className="card-head">
            <h3>Needs your attention</h3>
            <Link to="/proposals?status=review" className="link-more">See all <Icon name="arrow-right" size={14} /></Link>
          </div>
          {attention.length === 0 ? (
            <div className="mini-empty">
              <Icon name="check-circle" size={28} />
              <p>{s.total === 0 ? "Create your first proposal to get started." : "You're all caught up — nothing waiting on you."}</p>
            </div>
          ) : (
            <ul className="todo-list">
              {attention.map((p) => (
                <li key={p.id}>
                  <Link to={`/proposals/${p.id}`} className="todo-row">
                    <div className="todo-main">
                      <div className="row-title-sm">{p.project_title}</div>
                      <div className="row-sub">{p.client_name} · {relativeTime(p.updated_at)}</div>
                    </div>
                    <StatusStamp status={p.status} />
                    <Icon name="chevron-right" size={16} className="todo-chevron" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="table-wrap">
        <div className="card-head table-head">
          <h3>Recent proposals</h3>
          <Link to="/proposals" className="link-more">View all <Icon name="arrow-right" size={14} /></Link>
        </div>
        {loading ? (
          <div className="loading-block"><div className="spinner" /> Loading proposals…</div>
        ) : recent.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Icon name="file" size={26} /></div>
            <h3>No proposals yet</h3>
            <p>Create your first proposal to see it appear here.</p>
            <Link className="btn btn-primary" to="/proposals/new"><Icon name="plus" size={16} /> Create Proposal</Link>
          </div>
        ) : (
          <ProposalTable proposals={recent} />
        )}
      </section>
    </Layout>
  );
}

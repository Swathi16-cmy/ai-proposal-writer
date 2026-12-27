import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import Avatar from "../components/Avatar";
import Icon from "../components/Icon";
import useProposals from "../hooks/useProposals";
import { groupClients } from "../lib/clients";
import { currency, relativeTime } from "../lib/format";

const SORTS = {
  recent: (a, b) => (b.lastActivity > a.lastActivity ? 1 : -1),
  value: (a, b) => b.total - a.total,
  name: (a, b) => a.name.localeCompare(b.name),
};

export default function Clients() {
  const navigate = useNavigate();
  const { proposals, loading, error } = useProposals();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("recent");

  const clients = useMemo(() => {
    const term = q.trim().toLowerCase();
    return groupClients(proposals)
      .filter((c) => !term || [c.name, c.company, c.email].some((v) => (v || "").toLowerCase().includes(term)))
      .sort(SORTS[sort]);
  }, [proposals, q, sort]);

  const open = (c) => navigate(`/clients/${encodeURIComponent(c.key)}`);

  return (
    <Layout>
      <PageHeader
        eyebrow="Clients"
        title="Your clients"
        subtitle="Everyone you've written a proposal for, grouped automatically. Open a client to see their full history."
        actions={<Link to="/proposals/new" className="btn btn-primary"><Icon name="plus" size={16} /> New proposal</Link>}
      />
      {error && <div className="form-error">{error}</div>}

      <div className="toolbar">
        <div className="field-search">
          <Icon name="search" size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, company or email" aria-label="Search clients" />
        </div>
        <select className="toolbar-select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort clients">
          <option value="recent">Most recent activity</option>
          <option value="value">Highest value</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>

      {loading ? (
        <div className="table-wrap"><div className="loading-block"><div className="spinner" /> Loading clients…</div></div>
      ) : clients.length === 0 ? (
        <div className="table-wrap">
          <div className="empty-state">
            <div className="empty-icon"><Icon name="users" size={26} /></div>
            <h3>{q ? "No clients match" : "No clients yet"}</h3>
            <p>{q ? "Try a different search." : "Clients appear here automatically when you create a proposal."}</p>
            {!q && <Link className="btn btn-primary" to="/proposals/new">Create Proposal</Link>}
          </div>
        </div>
      ) : (
        <div className="card-grid">
          {clients.map((c) => (
            <div key={c.key} className="client-card" tabIndex={0} role="link" onClick={() => open(c)} onKeyDown={(e) => e.key === "Enter" && open(c)}>
              <div className="cc-head">
                <Avatar name={c.name} size={44} />
                <div className="cc-id">
                  <h3>{c.name}</h3>
                  <div className="row-sub">{c.company || c.email || "No company"}</div>
                </div>
                <Icon name="chevron-right" size={18} className="cc-chevron" />
              </div>
              <div className="cc-stats">
                <div><strong>{c.proposals.length}</strong><span>Proposals</span></div>
                <div><strong>{c.approvedCount}</strong><span>Approved</span></div>
                <div><strong>{currency(c.total)}</strong><span>Total value</span></div>
              </div>
              <div className="cc-foot"><Icon name="clock" size={13} /> Active {relativeTime(c.lastActivity)}</div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}

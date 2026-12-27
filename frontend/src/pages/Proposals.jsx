import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import ProposalTable from "../components/ProposalTable";
import ProposalCard from "../components/ProposalCard";
import ConfirmDialog from "../components/ConfirmDialog";
import Icon from "../components/Icon";
import useProposals from "../hooks/useProposals";
import { useToast } from "../context/ToastContext";
import { api } from "../api/client";
import { currency, STATUSES, STATUS_META } from "../lib/format";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "draft", label: STATUS_META.draft.label },
  { key: "review", label: "In review" },
  { key: "approved", label: STATUS_META.approved.label },
];
// Individual statuses (generated / edited) are valid in the URL too, e.g. from the pipeline chart.
const matchesStatus = (p, f) =>
  f === "all" || (f === "review" ? p.status === "generated" || p.status === "edited" : p.status === f);

const SORTS = {
  updated: { label: "Recently updated", fn: (a, b) => (b.updated_at > a.updated_at ? 1 : -1) },
  created: { label: "Newest first", fn: (a, b) => (b.created_at > a.created_at ? 1 : -1) },
  budget: { label: "Budget: high to low", fn: (a, b) => Number(b.budget || 0) - Number(a.budget || 0) },
  client: { label: "Client A–Z", fn: (a, b) => a.client_name.localeCompare(b.client_name) },
};

export default function Proposals() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const { proposals, loading, error, reload } = useProposals();
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const q = params.get("q") || "";
  const status = params.get("status") || "all";
  const sort = SORTS[params.get("sort")] ? params.get("sort") : "updated";
  const view = params.get("view") === "cards" ? "cards" : "table";

  const setParam = (key, value, def) => {
    const next = new URLSearchParams(params);
    if (!value || value === def) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.key, proposals.filter((p) => matchesStatus(p, f.key)).length])),
    [proposals]
  );

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return proposals
      .filter((p) => matchesStatus(p, status))
      .filter(
        (p) =>
          !term ||
          [p.project_title, p.client_name, p.client_company, p.client_email].some((v) => (v || "").toLowerCase().includes(term))
      )
      .sort(SORTS[sort].fn);
  }, [proposals, q, status, sort]);

  const total = visible.reduce((t, p) => t + Number(p.budget || 0), 0);
  const filtered = q || status !== "all";

  const handleDuplicate = async (p) => {
    try {
      await api.duplicateProposal(p.id);
      toast(`Duplicated “${p.project_title}”`);
      reload();
    } catch (err) {
      toast(err.message, "error");
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await api.deleteProposal(toDelete.id);
      toast("Proposal deleted");
      setToDelete(null);
      reload();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <PageHeader
        eyebrow="Proposals"
        title="All proposals"
        subtitle="Search, filter and open any proposal. Click a row to see the full details."
        actions={<Link to="/proposals/new" className="btn btn-primary"><Icon name="plus" size={16} /> Create Proposal</Link>}
      />

      {error && <div className="form-error">{error}</div>}

      <div className="toolbar">
        <div className="field-search">
          <Icon name="search" size={16} />
          <input
            value={q}
            onChange={(e) => setParam("q", e.target.value, "")}
            placeholder="Search by project, client or company"
            aria-label="Search proposals"
          />
          {q && (
            <button className="icon-btn" onClick={() => setParam("q", "", "")} aria-label="Clear search"><Icon name="x" size={14} /></button>
          )}
        </div>
        <select className="toolbar-select" value={sort} onChange={(e) => setParam("sort", e.target.value, "updated")} aria-label="Sort proposals">
          {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <div className="segmented" role="group" aria-label="View">
          <button className={view === "table" ? "on" : ""} onClick={() => setParam("view", "table", "table")} aria-label="Table view" title="Table view"><Icon name="list" size={16} /></button>
          <button className={view === "cards" ? "on" : ""} onClick={() => setParam("view", "cards", "table")} aria-label="Card view" title="Card view"><Icon name="grid" size={16} /></button>
        </div>
      </div>

      <div className="chips" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button key={f.key} className={`chip${status === f.key ? " on" : ""}`} onClick={() => setParam("status", f.key, "all")}>
            {f.label} <span className="chip-count">{counts[f.key]}</span>
          </button>
        ))}
        {(status === "generated" || status === "edited") && (
          <button className="chip on" onClick={() => setParam("status", "all", "all")}>
            {STATUS_META[status].label} <Icon name="x" size={12} />
          </button>
        )}
        <span className="chips-summary">{visible.length} shown · {currency(total)}</span>
      </div>

      {loading ? (
        <div className="table-wrap"><div className="loading-block"><div className="spinner" /> Loading proposals…</div></div>
      ) : visible.length === 0 ? (
        <div className="table-wrap">
          <div className="empty-state">
            <div className="empty-icon"><Icon name={filtered ? "search" : "file"} size={26} /></div>
            <h3>{filtered ? "No proposals match" : "No proposals yet"}</h3>
            <p>{filtered ? "Try a different search or clear the filters." : "Create your first proposal to see it here."}</p>
            {filtered ? (
              <button className="btn btn-secondary" onClick={() => setParams({}, { replace: true })}>Clear filters</button>
            ) : (
              <Link className="btn btn-primary" to="/proposals/new"><Icon name="plus" size={16} /> Create Proposal</Link>
            )}
          </div>
        </div>
      ) : view === "table" ? (
        <div className="table-wrap">
          <ProposalTable proposals={visible} onDuplicate={handleDuplicate} onDelete={setToDelete} />
        </div>
      ) : (
        <div className="card-grid">
          {visible.map((p) => (
            <ProposalCard key={p.id} proposal={p} onDuplicate={handleDuplicate} onDelete={setToDelete} />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        danger
        busy={busy}
        title="Delete this proposal?"
        message={toDelete ? `“${toDelete.project_title}” and its version history will be permanently removed. This cannot be undone.` : ""}
        confirmLabel="Delete proposal"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </Layout>
  );
}

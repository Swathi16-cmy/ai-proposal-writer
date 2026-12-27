import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import ProposalTable from "../components/ProposalTable";
import ConfirmDialog from "../components/ConfirmDialog";
import Avatar from "../components/Avatar";
import Icon from "../components/Icon";
import useProposals from "../hooks/useProposals";
import { useToast } from "../context/ToastContext";
import { api } from "../api/client";
import { groupClients } from "../lib/clients";
import { currency, shortDate, relativeTime } from "../lib/format";

export default function ClientDetail() {
  const { key } = useParams();
  const toast = useToast();
  const { proposals, loading, error, reload } = useProposals();
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const client = useMemo(() => groupClients(proposals).find((c) => c.key === key), [proposals, key]);

  const handleDuplicate = async (p) => {
    try {
      await api.duplicateProposal(p.id);
      toast("Proposal duplicated");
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

  if (loading) return <Layout><div className="loading-block"><div className="spinner" /> Loading client…</div></Layout>;

  if (!client) {
    return (
      <Layout>
        <div className="empty-state">
          <div className="empty-icon"><Icon name="users" size={26} /></div>
          <h3>Client not found</h3>
          <p>{error || "This client has no proposals any more."}</p>
          <Link className="btn btn-primary" to="/clients">Back to clients</Link>
        </div>
      </Layout>
    );
  }

  const newParams = new URLSearchParams({ client_name: client.name });
  if (client.company) newParams.set("client_company", client.company);
  if (client.email) newParams.set("client_email", client.email);

  const sorted = client.proposals.slice().sort((a, b) => (b.updated_at > a.updated_at ? 1 : -1));
  const rate = client.proposals.length ? Math.round((client.approvedCount / client.proposals.length) * 100) : 0;
  const first = client.proposals.reduce((m, p) => (p.created_at < m ? p.created_at : m), client.proposals[0].created_at);

  return (
    <Layout>
      <PageHeader
        back={{ to: "/clients", label: "All clients" }}
        eyebrow="Client"
        title={client.name}
        subtitle={client.company || "Independent client"}
        actions={<Link to={`/proposals/new?${newParams}`} className="btn btn-primary"><Icon name="plus" size={16} /> New proposal for {client.name.split(" ")[0]}</Link>}
      />
      {error && <div className="form-error">{error}</div>}

      <div className="client-layout">
        <div>
          <div className="stat-grid stat-grid-4">
            <div className="stat-card static"><div className="stat-label">Proposals</div><div className="stat-value">{client.proposals.length}</div></div>
            <div className="stat-card static"><div className="stat-label">Approved</div><div className="stat-value">{client.approvedCount}</div><div className="stat-hint">{rate}% of proposals</div></div>
            <div className="stat-card static"><div className="stat-label">Total value</div><div className="stat-value">{currency(client.total)}</div></div>
            <div className="stat-card static"><div className="stat-label">Approved value</div><div className="stat-value accent">{currency(client.approvedValue)}</div></div>
          </div>

          <section className="table-wrap">
            <div className="card-head table-head"><h3>Proposals for {client.name}</h3></div>
            <ProposalTable proposals={sorted} hideClient onDuplicate={handleDuplicate} onDelete={setToDelete} />
          </section>
        </div>

        <aside className="side-panel">
          <div className="card">
            <div className="client-profile">
              <Avatar name={client.name} size={64} />
              <h3>{client.name}</h3>
            </div>
            <div className="summary-row"><span><Icon name="building" size={14} /> Company</span><span>{client.company || "—"}</span></div>
            <div className="summary-row">
              <span><Icon name="mail" size={14} /> Email</span>
              <span>{client.email ? <a className="inline-link" href={`mailto:${client.email}`}>{client.email}</a> : "—"}</span>
            </div>
            <div className="summary-row"><span><Icon name="clock" size={14} /> Client since</span><span>{shortDate(first)}</span></div>
            <div className="summary-row"><span><Icon name="history" size={14} /> Last activity</span><span>{relativeTime(client.lastActivity)}</span></div>
            {client.email && (
              <a className="btn btn-secondary btn-sm btn-block" style={{ marginTop: 12 }} href={`mailto:${client.email}`}>
                <Icon name="mail" size={14} /> Email client
              </a>
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={!!toDelete}
        danger
        busy={busy}
        title="Delete this proposal?"
        message={toDelete ? `“${toDelete.project_title}” and its version history will be permanently removed.` : ""}
        confirmLabel="Delete proposal"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </Layout>
  );
}

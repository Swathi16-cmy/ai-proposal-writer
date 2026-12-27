import React, { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import Icon from "../components/Icon";
import { Donut, Bars, BarLabels } from "../components/Charts";
import useProposals from "../hooks/useProposals";
import { groupClients } from "../lib/clients";
import { currency, compactCurrency, STATUSES, STATUS_META } from "../lib/format";

function lastMonths(n) {
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ y: d.getFullYear(), m: d.getMonth(), label: d.toLocaleDateString(undefined, { month: "short" }) });
  }
  return out;
}

export default function Analytics() {
  const navigate = useNavigate();
  const { proposals, loading, error } = useProposals();

  const a = useMemo(() => {
    const n = proposals.length;
    const approved = proposals.filter((p) => p.status === "approved");
    const withBudget = proposals.filter((p) => p.budget);
    const withTimeline = proposals.filter((p) => p.timeline_weeks);
    const months = lastMonths(6).map((mo) => {
      const inMonth = proposals.filter((p) => {
        const d = new Date(p.created_at.endsWith("Z") ? p.created_at : `${p.created_at}Z`);
        return d.getFullYear() === mo.y && d.getMonth() === mo.m;
      });
      return {
        label: mo.label,
        count: inMonth.length,
        value: inMonth.reduce((t, p) => t + Number(p.budget || 0), 0),
      };
    });
    const tones = {};
    proposals.forEach((p) => { tones[p.tone || "professional"] = (tones[p.tone || "professional"] || 0) + 1; });
    return {
      n,
      approved: approved.length,
      rate: n ? Math.round((approved.length / n) * 100) : 0,
      approvedValue: approved.reduce((t, p) => t + Number(p.budget || 0), 0),
      pipeline: proposals.reduce((t, p) => t + Number(p.budget || 0), 0),
      avgValue: withBudget.length ? withBudget.reduce((t, p) => t + Number(p.budget), 0) / withBudget.length : 0,
      avgWeeks: withTimeline.length ? withTimeline.reduce((t, p) => t + p.timeline_weeks, 0) / withTimeline.length : 0,
      counts: Object.fromEntries(STATUSES.map((s) => [s, proposals.filter((p) => p.status === s).length])),
      months,
      tones: Object.entries(tones).sort((x, y) => y[1] - x[1]),
      topClients: groupClients(proposals).sort((x, y) => y.total - x.total).slice(0, 5),
    };
  }, [proposals]);

  const kpis = [
    { label: "Approval rate", value: `${a.rate}%`, hint: `${a.approved} of ${a.n} approved`, icon: "check-circle" },
    { label: "Approved value", value: currency(a.approvedValue), hint: `${currency(a.pipeline)} total pipeline`, icon: "dollar" },
    { label: "Average proposal", value: currency(a.avgValue ? Math.round(a.avgValue) : 0), hint: "Across proposals with a budget", icon: "trend" },
    { label: "Average timeline", value: a.avgWeeks ? `${a.avgWeeks.toFixed(1).replace(/\.0$/, "")} wk` : "—", hint: "Across proposals with a timeline", icon: "clock" },
  ];
  const maxClient = Math.max(1, ...a.topClients.map((c) => c.total));
  const maxTone = Math.max(1, ...a.tones.map((t) => t[1]));

  return (
    <Layout>
      <PageHeader eyebrow="Analytics" title="Performance overview" subtitle="How your proposals are moving through the pipeline. Click any chart segment or client to dig in." />
      {error && <div className="form-error">{error}</div>}

      {loading ? (
        <div className="loading-block"><div className="spinner" /> Crunching numbers…</div>
      ) : a.n === 0 ? (
        <div className="table-wrap">
          <div className="empty-state">
            <div className="empty-icon"><Icon name="chart" size={26} /></div>
            <h3>Nothing to analyse yet</h3>
            <p>Charts appear once you've created a few proposals.</p>
            <Link className="btn btn-primary" to="/proposals/new">Create Proposal</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="stat-grid stat-grid-4">
            {kpis.map((k) => (
              <div key={k.label} className="stat-card static">
                <div className="stat-top"><span className="stat-label">{k.label}</span><span className="stat-icon"><Icon name={k.icon} size={16} /></span></div>
                <div className="stat-value">{k.value}</div>
                <div className="stat-hint">{k.hint}</div>
              </div>
            ))}
          </div>

          <div className="grid-2">
            <section className="card">
              <div className="card-head"><h3>Status breakdown</h3></div>
              <div className="donut-wrap">
                <Donut
                  segments={STATUSES.map((s) => ({ key: s, label: STATUS_META[s].label, value: a.counts[s], color: STATUS_META[s].color }))}
                  centerValue={a.n} centerLabel="proposals"
                  onSelect={(k) => navigate(`/proposals?status=${k}`)}
                />
                <ul className="legend legend-tight">
                  {STATUSES.map((s) => (
                    <li key={s}>
                      <Link to={`/proposals?status=${s}`} className="legend-row">
                        <span className="dot" style={{ background: STATUS_META[s].color }} />
                        <span className="legend-name">{STATUS_META[s].label}</span>
                        <span className="legend-count">{a.counts[s]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="card">
              <div className="card-head"><h3>Proposals created · last 6 months</h3></div>
              <Bars data={a.months.map((m) => ({ label: m.label, value: m.count }))} />
              <BarLabels data={a.months.map((m) => ({ label: m.label, value: m.count }))} />
              <div className="muted small" style={{ marginTop: 8 }}>Value created: {a.months.map((m) => compactCurrency(m.value)).join(" · ")}</div>
            </section>
          </div>

          <div className="grid-2">
            <section className="card">
              <div className="card-head"><h3>Top clients by value</h3><Link to="/clients" className="link-more">All clients <Icon name="arrow-right" size={14} /></Link></div>
              <ul className="hbars">
                {a.topClients.map((c) => (
                  <li key={c.key}>
                    <Link to={`/clients/${encodeURIComponent(c.key)}`} className="hbar-row">
                      <span className="hbar-name">{c.name}</span>
                      <span className="hbar-track"><span className="hbar-fill" style={{ width: `${(c.total / maxClient) * 100}%` }} /></span>
                      <span className="hbar-val">{currency(c.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card">
              <div className="card-head"><h3>Tone used</h3></div>
              <ul className="hbars">
                {a.tones.map(([tone, count]) => (
                  <li key={tone}>
                    <div className="hbar-row">
                      <span className="hbar-name" style={{ textTransform: "capitalize" }}>{tone}</span>
                      <span className="hbar-track"><span className="hbar-fill alt" style={{ width: `${(count / maxTone) * 100}%` }} /></span>
                      <span className="hbar-val">{count}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </Layout>
  );
}

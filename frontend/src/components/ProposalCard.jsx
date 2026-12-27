import React from "react";
import { useNavigate } from "react-router-dom";
import StatusStamp from "./StatusStamp";
import Icon from "./Icon";
import Avatar from "./Avatar";
import { currency, relativeTime } from "../lib/format";

export default function ProposalCard({ proposal: p, onDuplicate, onDelete }) {
  const navigate = useNavigate();
  return (
    <div
      className="proposal-card"
      tabIndex={0}
      role="link"
      onClick={() => navigate(`/proposals/${p.id}`)}
      onKeyDown={(e) => e.key === "Enter" && navigate(`/proposals/${p.id}`)}
    >
      <div className="pc-top">
        <StatusStamp status={p.status} />
        <div className="pc-actions">
          <button className="icon-btn" title="Duplicate" aria-label={`Duplicate ${p.project_title}`} onClick={(e) => { e.stopPropagation(); onDuplicate(p); }}>
            <Icon name="copy" size={15} />
          </button>
          <button className="icon-btn icon-btn-danger" title="Delete" aria-label={`Delete ${p.project_title}`} onClick={(e) => { e.stopPropagation(); onDelete(p); }}>
            <Icon name="trash" size={15} />
          </button>
        </div>
      </div>
      <h3 className="pc-title">{p.project_title}</h3>
      <div className="pc-client">
        <Avatar name={p.client_name} size={26} />
        <span>{p.client_name}{p.client_company ? ` · ${p.client_company}` : ""}</span>
      </div>
      <div className="pc-foot">
        <span className="pc-budget">{currency(p.budget, "No budget")}</span>
        <span className="pc-time"><Icon name="clock" size={13} /> {relativeTime(p.updated_at)}</span>
      </div>
    </div>
  );
}

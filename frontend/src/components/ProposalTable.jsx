import React from "react";
import { useNavigate } from "react-router-dom";
import StatusStamp from "./StatusStamp";
import Icon from "./Icon";
import Avatar from "./Avatar";
import { currency, shortDate, relativeTime } from "../lib/format";

export default function ProposalTable({ proposals, onDuplicate, onDelete, hideClient = false }) {
  const navigate = useNavigate();
  const open = (id) => navigate(`/proposals/${id}`);
  const stop = (fn) => (e) => {
    e.stopPropagation();
    fn();
  };

  return (
    <div className="table-scroll">
      <table className="proposal-table">
        <thead>
          <tr>
            <th>Project</th>
            {!hideClient && <th>Client</th>}
            <th>Budget</th>
            <th>Status</th>
            <th>Updated</th>
            {(onDuplicate || onDelete) && <th className="th-actions"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {proposals.map((p) => (
            <tr
              key={p.id}
              className="clickable"
              tabIndex={0}
              onClick={() => open(p.id)}
              onKeyDown={(e) => e.key === "Enter" && open(p.id)}
            >
              <td>
                <div className="row-title">{p.project_title}</div>
                <div className="row-sub">Created {shortDate(p.created_at)}</div>
              </td>
              {!hideClient && (
                <td>
                  <div className="client-cell">
                    <Avatar name={p.client_name} size={28} />
                    <div>
                      <div className="row-title-sm">{p.client_name}</div>
                      {p.client_company && <div className="row-sub">{p.client_company}</div>}
                    </div>
                  </div>
                </td>
              )}
              <td className="num">{currency(p.budget)}</td>
              <td><StatusStamp status={p.status} /></td>
              <td title={shortDate(p.updated_at)}>{relativeTime(p.updated_at)}</td>
              {(onDuplicate || onDelete) && (
                <td className="td-actions">
                  {onDuplicate && (
                    <button className="icon-btn" title="Duplicate" aria-label={`Duplicate ${p.project_title}`} onClick={stop(() => onDuplicate(p))}>
                      <Icon name="copy" size={16} />
                    </button>
                  )}
                  {onDelete && (
                    <button className="icon-btn icon-btn-danger" title="Delete" aria-label={`Delete ${p.project_title}`} onClick={stop(() => onDelete(p))}>
                      <Icon name="trash" size={16} />
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

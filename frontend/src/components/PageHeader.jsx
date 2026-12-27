import React from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon";

export default function PageHeader({ eyebrow, title, subtitle, actions, back }) {
  return (
    <div className="page-header">
      <div className="page-header-main">
        {back && (
          <Link to={back.to} className="back-link">
            <Icon name="arrow-left" size={14} /> {back.label}
          </Link>
        )}
        {eyebrow && <span className="page-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

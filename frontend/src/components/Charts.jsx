import React from "react";

// Donut chart with clickable segments. segments: [{ key, label, value, color }]
export function Donut({ segments, centerValue, centerLabel, onSelect, size = 168 }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = 62;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 160 160" width={size} height={size} role="img" aria-label={`${centerLabel}: ${centerValue}`}>
      <circle cx="80" cy="80" r={r} fill="none" stroke="var(--border)" strokeWidth="16" />
      {total > 0 &&
        segments.map((s) => {
          if (!s.value) return null;
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={s.key}
              cx="80" cy="80" r={r} fill="none"
              stroke={s.color} strokeWidth="16"
              strokeDasharray={`${Math.max(len - 2, 0.5)} ${c - Math.max(len - 2, 0.5)}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 80 80)"
              className={onSelect ? "donut-seg clickable" : "donut-seg"}
              onClick={onSelect ? () => onSelect(s.key) : undefined}
            >
              <title>{`${s.label}: ${s.value}`}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
      <text x="80" y="78" textAnchor="middle" className="donut-value">{centerValue}</text>
      <text x="80" y="97" textAnchor="middle" className="donut-label">{centerLabel}</text>
    </svg>
  );
}

// Simple vertical bar chart. data: [{ label, value }]
export function Bars({ data, format = (v) => v, height = 180 }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / data.length;
  return (
    <svg viewBox={`0 0 100 ${height / 2}`} preserveAspectRatio="none" className="bars-svg" style={{ height }} role="img" aria-label="Bar chart">
      {[0.25, 0.5, 0.75, 1].map((g) => (
        <line key={g} x1="0" x2="100" y1={(height / 2) * (1 - g) } y2={(height / 2) * (1 - g)} stroke="var(--border)" strokeWidth="0.3" strokeDasharray="1 1.5" vectorEffect="non-scaling-stroke" />
      ))}
      {data.map((d, i) => {
        const h = (d.value / max) * (height / 2 - 8);
        return (
          <rect
            key={d.label}
            x={i * w + w * 0.2} width={w * 0.6}
            y={height / 2 - h} height={Math.max(h, d.value ? 0.8 : 0)}
            rx="1.2" fill="var(--accent)" opacity={d.value ? 0.9 : 0.25}
          >
            <title>{`${d.label}: ${format(d.value)}`}</title>
          </rect>
        );
      })}
    </svg>
  );
}

export function BarLabels({ data, format = (v) => v }) {
  return (
    <div className="bar-labels">
      {data.map((d) => (
        <div key={d.label} className="bar-label">
          <span className="bar-label-value">{format(d.value)}</span>
          <span className="bar-label-text">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

// Horizontal stacked bar for the pipeline. segments: [{ key, label, value, color }]
export function StackBar({ segments, onSelect }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  return (
    <div className="stackbar" role="img" aria-label="Proposals by status">
      {total === 0 ? (
        <div className="stackbar-empty" />
      ) : (
        segments.filter((s) => s.value).map((s) => (
          <button
            key={s.key}
            type="button"
            className="stackbar-seg"
            style={{ flexGrow: s.value, background: s.color }}
            onClick={() => onSelect && onSelect(s.key)}
            title={`${s.label}: ${s.value}`}
            aria-label={`${s.label}: ${s.value}`}
          />
        ))
      )}
    </div>
  );
}

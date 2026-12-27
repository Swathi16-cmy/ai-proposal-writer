export function currency(value, empty = "—") {
  if (value === null || value === undefined || value === "") return empty;
  return `$${Number(value).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export function compactCurrency(value) {
  const n = Number(value || 0);
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 10_000) return `$${Math.round(n / 1000)}k`;
  return currency(n);
}

export function shortDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function relativeTime(value) {
  if (!value) return "";
  // The API returns naive UTC timestamps; treat them as UTC so "5 minutes ago" is right in every timezone.
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (Number.isNaN(diff)) return shortDate(value);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} d ago`;
  return shortDate(value);
}

export function initials(name = "") {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export const STATUSES = ["draft", "generated", "edited", "approved"];

export const STATUS_META = {
  draft: { label: "Draft", hint: "No content yet", color: "var(--st-draft)" },
  generated: { label: "AI Draft", hint: "Awaiting your review", color: "var(--st-generated)" },
  edited: { label: "Edited", hint: "Edited by you", color: "var(--st-edited)" },
  approved: { label: "Approved", hint: "Ready to send", color: "var(--st-approved)" },
};

// Deterministic soft colour for an avatar, based on a string.
const AVATAR_HUES = [18, 32, 150, 205, 262, 330, 95, 175];
export function avatarStyle(seed = "") {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const hue = AVATAR_HUES[h % AVATAR_HUES.length];
  return { background: `hsl(${hue} 45% 42%)`, color: "#fff" };
}

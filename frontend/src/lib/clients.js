// The API has no separate "client" record: clients are derived from the proposals you have written.
export function clientKey(p) {
  const base = (p.client_email || `${p.client_name}|${p.client_company || ""}`).trim().toLowerCase();
  return base;
}

export function groupClients(proposals) {
  const map = new Map();
  for (const p of proposals) {
    const key = clientKey(p);
    let c = map.get(key);
    if (!c) {
      c = {
        key,
        name: p.client_name,
        company: p.client_company,
        email: p.client_email,
        proposals: [],
        total: 0,
        approvedValue: 0,
        approvedCount: 0,
        lastActivity: p.updated_at,
      };
      map.set(key, c);
    }
    c.proposals.push(p);
    c.total += Number(p.budget || 0);
    if (p.status === "approved") {
      c.approvedCount += 1;
      c.approvedValue += Number(p.budget || 0);
    }
    if (p.updated_at > c.lastActivity) c.lastActivity = p.updated_at;
    // prefer the most complete contact details we have seen
    if (!c.company && p.client_company) c.company = p.client_company;
    if (!c.email && p.client_email) c.email = p.client_email;
  }
  return [...map.values()];
}

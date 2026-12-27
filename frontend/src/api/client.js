// Dev: the API runs separately on :8000. Production build with no VITE_API_BASE_URL set:
// the API is served from the same origin as the page (the Docker image does this).
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? "http://localhost:8000" : "");

function getToken() {
  return localStorage.getItem("apw_token");
}

async function request(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null;

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await res.json() : await res.text();

  if (!res.ok) {
    const message = (isJson && (data.detail || data.message)) || "Something went wrong. Please try again.";
    throw new Error(typeof message === "string" ? message : JSON.stringify(message));
  }

  return data;
}

export const api = {
  // Auth
  register: (payload) => request("/auth/register", { method: "POST", body: payload, auth: false }),
  login: (payload) => request("/auth/login", { method: "POST", body: payload, auth: false }),
  me: () => request("/auth/me"),
  updateProfile: (payload) => request("/auth/me", { method: "PUT", body: payload }),
  changePassword: (payload) => request("/auth/change-password", { method: "POST", body: payload }),

  // Dashboard
  stats: () => request("/proposals/stats"),

  // Proposals
  listProposals: () => request("/proposals"),
  getProposal: (id) => request(`/proposals/${id}`),
  createProposal: (payload) => request("/proposals", { method: "POST", body: payload }),
  updateProposal: (id, payload) => request(`/proposals/${id}`, { method: "PUT", body: payload }),
  duplicateProposal: (id) => request(`/proposals/${id}/duplicate`, { method: "POST" }),
  deleteProposal: (id) => request(`/proposals/${id}`, { method: "DELETE" }),
  generateProposal: (id, payload) => request(`/proposals/${id}/generate`, { method: "POST", body: payload }),
  saveProposalContent: (id, content) => request(`/proposals/${id}/content`, { method: "PUT", body: { content } }),
  approveProposal: (id) => request(`/proposals/${id}/approve`, { method: "POST" }),
  listVersions: (id) => request(`/proposals/${id}/versions`),

  // PDF export (binary response, handled separately)
  downloadPdf: async (id) => {
    const token = getToken();
    const res = await fetch(`${API_BASE_URL}/proposals/${id}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || "Could not generate the PDF.");
    }
    const blob = await res.blob();
    const disposition = res.headers.get("content-disposition") || "";
    const match = disposition.match(/filename="?([^"]+)"?/);
    return { blob, filename: match ? match[1] : "proposal.pdf" };
  },
};

export { API_BASE_URL };

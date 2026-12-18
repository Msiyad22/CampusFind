import { API_BASE_URL } from "./apiConfig";

const ADMIN_API_URL = `${API_BASE_URL}/admin`;

async function request(path, token, options = {}) {
  let response;
  try {
    response = await fetch(`${ADMIN_API_URL}${path}`, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, ...(options.body ? { "Content-Type": "application/json" } : {}) },
    });
  } catch {
    throw new Error("Unable to reach CampusFind. Check that the backend is running and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to process administrator request.");
  return data;
}

export function getAdminStats(token) { return request("/stats", token); }
export function listAdminUsers(token, query = "") { return request(`/users${query ? `?q=${encodeURIComponent(query)}` : ""}`, token); }
export function updateUserStatus(token, id, active) { return request(`/users/${encodeURIComponent(id)}/${active ? "reactivate" : "deactivate"}`, token, { method: "PATCH" }); }
export function listAdminItems(token, query = "") { return request(`/items${query ? `?${query}` : ""}`, token); }
export function deleteAdminItem(token, id, reason) { return request(`/items/${encodeURIComponent(id)}`, token, { method: "DELETE", body: JSON.stringify({ reason }) }); }
export function listAdminClaims(token, status = "") { return request(`/claims${status ? `?status=${encodeURIComponent(status)}` : ""}`, token); }

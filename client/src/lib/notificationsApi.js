import { API_BASE_URL } from "./apiConfig";

const NOTIFICATIONS_API_URL = `${API_BASE_URL}/notifications`;

async function request(path, token, options = {}) {
  let response;
  try {
    response = await fetch(`${NOTIFICATIONS_API_URL}${path}`, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, ...(options.body ? { "Content-Type": "application/json" } : {}) },
    });
  } catch {
    throw new Error("Unable to reach CampusFind. Check that the backend is running and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to load notifications.");
  return data;
}

export function listNotifications(token, limit = 20) { return request(`/?limit=${limit}`, token); }
export function getUnreadNotificationCount(token) { return request("/unread-count", token); }
export function markNotificationRead(token, id) { return request(`/${encodeURIComponent(id)}/read`, token, { method: "PATCH" }); }
export function markAllNotificationsRead(token) { return request("/read-all", token, { method: "PATCH" }); }

import { API_BASE_URL } from "./apiConfig";

const ITEMS_API_URL = `${API_BASE_URL}/items`;

async function request(path, token, { method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(`${ITEMS_API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error("Unable to reach CampusFind. Check that the backend is running and try again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Unable to process item report.");
  }
  return data;
}

export async function listItems(token, filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const query = params.toString();
  return request(query ? `/?${query}` : "/", token);
}

export function listMyItems(token) {
  return request("/mine", token);
}

export function createItem(token, item) {
  return request("/", token, { method: "POST", body: toFormData(item) });
}

export function updateItem(token, id, updates) {
  return request(`/${encodeURIComponent(id)}`, token, { method: "PATCH", body: toFormData(updates) });
}

export function deleteItem(token, id) {
  return request(`/${encodeURIComponent(id)}`, token, { method: "DELETE" });
}

export function removeItemImage(token, id) {
  return request(`/${encodeURIComponent(id)}/image`, token, { method: "DELETE" });
}

function toFormData(values) {
  const formData = new FormData();
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined || value === null || key === "imageUrl") return;
    if (key === "imageFile") {
      if (value instanceof File) formData.append("image", value);
      return;
    }
    if (key === "removeImage") return;
    formData.append(key, String(value));
  });
  return formData;
}

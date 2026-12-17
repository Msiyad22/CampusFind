const API_BASE_URL = "http://localhost:5000/api/items";

async function request(path, token, { method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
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
  return request("/", token, { method: "POST", body: item });
}

export function updateItem(token, id, updates) {
  return request(`/${encodeURIComponent(id)}`, token, { method: "PATCH", body: updates });
}

export function deleteItem(token, id) {
  return request(`/${encodeURIComponent(id)}`, token, { method: "DELETE" });
}

import { API_BASE_URL } from "./apiConfig";

const CLAIMS_API_URL = `${API_BASE_URL}/claims`;

async function request(path, token, options = {}) {
  let response;
  try {
    response = await fetch(`${CLAIMS_API_URL}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error("Unable to reach CampusFind. Check that the backend is running and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to process claim.");
  return data;
}

export function createClaim(token, itemId, ownershipDescription) {
  return request("/", token, {
    method: "POST",
    body: JSON.stringify({ itemId, ownershipDescription }),
  });
}

export function listMyClaims(token) {
  return request("/mine", token);
}

export function listReceivedClaims(token) {
  return request("/received", token);
}

export function approveClaim(token, id) {
  return request(`/${encodeURIComponent(id)}/approve`, token, { method: "PATCH" });
}

export function rejectClaim(token, id) {
  return request(`/${encodeURIComponent(id)}/reject`, token, { method: "PATCH" });
}

export function returnClaim(token, id) {
  return request(`/${encodeURIComponent(id)}/return`, token, { method: "PATCH" });
}

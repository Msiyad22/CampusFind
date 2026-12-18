import { API_BASE_URL } from "./apiConfig";

const AUTH_API_URL = `${API_BASE_URL}/auth`;
const SESSION_KEY = "campusfind.auth";

async function request(path, { body, token } = {}) {
  let response;
  try {
    response = await fetch(`${AUTH_API_URL}${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error("Unable to reach CampusFind. Check that the backend is running and try again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || "Something went wrong. Please try again.");
    error.status = response.status;
    throw error;
  }

  return data;
}

export function registerUser({ name, email, password }) {
  return request("/register", { body: { name, email, password } });
}

export function loginUser({ email, password }) {
  return request("/login", { body: { email, password } });
}

export function getCurrentUser(token) {
  return request("/me", { token });
}

export function saveSession(token) {
  sessionStorage.setItem(SESSION_KEY, token);
}

export function readSession() {
  return sessionStorage.getItem(SESSION_KEY);
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

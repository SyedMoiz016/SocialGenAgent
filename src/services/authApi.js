import { API_BASE_URL } from "./apiConfig";
const TOKEN_KEY = "socialgen_token";
const USER_KEY = "socialgen_user";

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser() {
  const rawUser = localStorage.getItem(USER_KEY);
  return rawUser ? JSON.parse(rawUser) : null;
}

export function saveAuthSession({ token, user }) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event("socialgen-auth-updated"));
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function authRequest(path, body) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.message || "Authentication request failed.");
  }

  return payload;
}

export async function loginUser(credentials) {
  const payload = await authRequest("/auth/login", credentials);
  saveAuthSession(payload);
  return payload;
}

export function signupUser(userData) {
  return authRequest("/auth/signup", userData);
}

export function requestPasswordReset(email) {
  return authRequest("/auth/password-reset/request", { email });
}

export function resetPassword(passwordData) {
  return authRequest("/auth/password-reset/confirm", passwordData);
}

export async function updateUserProfile(profileData) {
  const response = await fetch(`${API_BASE_URL}/auth/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAuthToken() || ""}`,
    },
    body: JSON.stringify(profileData),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.message || "Failed to update profile.");
  }

  saveAuthSession({
    token: getAuthToken(),
    user: payload.user,
  });

  return payload;
}

export async function changePassword(passwordData) {
  const response = await fetch(`${API_BASE_URL}/auth/password`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAuthToken() || ""}`,
    },
    body: JSON.stringify(passwordData),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message || "Failed to change password.");
  return payload;
}

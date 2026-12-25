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
    const error = new Error(payload?.message || "Authentication request failed.");
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export async function loginUser(credentials) {
  const payload = await authRequest("/auth/login", credentials);
  if (payload?.token) saveAuthSession(payload);
  return payload;
}

export async function verifyTwoFactorLogin(challengeId, otp) {
  const payload = await authRequest("/auth/2fa/login/verify", { challengeId, otp });
  if (payload?.token) saveAuthSession(payload);
  return payload;
}

export function resendTwoFactorLogin(challengeId) {
  return authRequest("/auth/2fa/login/resend", { challengeId });
}

export async function getTwoFactorLoginStatus(challengeId) {
  const response = await fetch(`${API_BASE_URL}/auth/2fa/login/${encodeURIComponent(challengeId)}`);
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message || "Two-step verification request is unavailable.");
  return payload;
}

export function signupUser(userData) {
  return authRequest("/auth/register", userData);
}

export function verifyEmail(verificationData) {
  return authRequest("/auth/verify-email", verificationData);
}

export function resendVerificationCode(verificationId) {
  return authRequest("/auth/resend-otp", { verificationId });
}

export async function getVerificationStatus(verificationId) {
  const response = await fetch(`${API_BASE_URL}/auth/verification/${encodeURIComponent(verificationId)}`);
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message || "Verification request is unavailable.");
  return payload;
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

async function protectedAuthRequest(path, method = "GET", body) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAuthToken() || ""}`,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload?.message || "Security request failed.");
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return payload;
}

export function getTwoFactorStatus() {
  return protectedAuthRequest("/auth/2fa/status");
}

export function startTwoFactorAction(action, currentPassword) {
  return protectedAuthRequest("/auth/2fa/start", "POST", { action, currentPassword });
}

export function resendTwoFactorCode(challengeId) {
  return protectedAuthRequest("/auth/2fa/resend", "POST", { challengeId });
}

export function verifyTwoFactorCode(challengeId, otp) {
  return protectedAuthRequest("/auth/2fa/verify", "POST", { challengeId, otp });
}

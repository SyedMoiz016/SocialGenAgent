import { getAuthToken } from "./authApi";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : "http://localhost:5000/api");

async function socialRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAuthToken() || ""}`,
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.message || "Social account request failed.");
  }

  return payload;
}

export async function getConnectedAccounts() {
  const payload = await socialRequest("/social/accounts");
  return payload.data || [];
}

export async function startSocialConnect(platform) {
  if (!getAuthToken()) {
    throw new Error("Please log in before connecting a social account.");
  }

  const payload = await socialRequest(`/social/${platform}/connect`);
  window.location.href = payload.authorizationUrl;
}

export async function disconnectSocialAccount(accountId) {
  return socialRequest(`/social/${accountId}`, {
    method: "DELETE",
  });
}

export async function publishGeneratedContent({ socialAccountId, contentId, text, caption, hashtags, callToAction, mediaUrl }) {
  const payload = await socialRequest("/social/publish", {
    method: "POST",
    body: JSON.stringify({
      socialAccountId,
      contentId,
      text,
      caption,
      hashtags,
      callToAction,
      mediaUrl,
    }),
  });

  return payload.data;
}

export async function scheduleGeneratedContent({ socialAccountId, contentId, text, caption, hashtags, callToAction, mediaUrl, scheduledAt }) {
  const payload = await socialRequest("/social/schedule", {
    method: "POST",
    body: JSON.stringify({
      socialAccountId,
      contentId,
      text,
      caption,
      hashtags,
      callToAction,
      mediaUrl,
      scheduledAt,
    }),
  });

  return payload.data;
}

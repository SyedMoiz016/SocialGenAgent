import { getAuthToken } from "./authApi";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : "http://localhost:5000/api");

async function schedulerRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAuthToken() || ""}`,
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message || "Scheduler request failed.");
  return payload;
}

export async function getSchedulerOverview({ from, to, platform = "all" } = {}) {
  const params = new URLSearchParams({ platform });
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const payload = await schedulerRequest(`/scheduler/overview?${params.toString()}`);
  return payload;
}

export async function getSchedulerCampaign(id) {
  const payload = await schedulerRequest(`/scheduler/campaigns/${id}`);
  return payload.data;
}

export async function createScheduledPost(post) {
  const payload = await schedulerRequest("/scheduler/posts", {
    method: "POST",
    body: JSON.stringify(post),
  });
  return payload.data;
}

export async function reschedulePost(id, scheduledAt) {
  const payload = await schedulerRequest(`/scheduler/posts/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ scheduledAt }),
  });
  return payload.data;
}

export async function cancelScheduledPost(id) {
  const payload = await schedulerRequest(`/scheduler/posts/${id}/cancel`, { method: "POST" });
  return payload.data;
}

export async function deleteScheduledPost(id) {
  return schedulerRequest(`/scheduler/posts/${id}`, { method: "DELETE" });
}

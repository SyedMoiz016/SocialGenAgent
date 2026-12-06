import { getAuthToken } from "./authApi";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : "http://localhost:5000/api");

export async function getAnalyticsOverview() {
  const response = await fetch(`${API_BASE_URL}/analytics/overview`, {
    headers: { Authorization: `Bearer ${getAuthToken() || ""}` },
  });
  const payload = await response.json().catch(() => null);

  if (!response.ok) throw new Error(payload?.message || "Failed to load analytics.");
  return payload.data;
}

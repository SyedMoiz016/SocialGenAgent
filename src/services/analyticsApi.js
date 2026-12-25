import { getAuthToken } from "./authApi";
import { API_BASE_URL } from "./apiConfig";

export async function getAnalyticsOverview() {
  const response = await fetch(`${API_BASE_URL}/analytics/overview`, {
    headers: { Authorization: `Bearer ${getAuthToken() || ""}` },
  });
  const payload = await response.json().catch(() => null);

  if (!response.ok) throw new Error(payload?.message || "Failed to load analytics.");
  return payload.data;
}

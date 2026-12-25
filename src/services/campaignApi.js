import { getAuthToken } from "./authApi";
import { API_BASE_URL } from "./apiConfig";


async function campaignRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAuthToken() || ""}`,
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message || "Campaign request failed.");
  return payload;
}

export async function getCampaigns(search = "") {
  const query = search ? `?search=${encodeURIComponent(search)}` : "";
  const payload = await campaignRequest(`/campaigns${query}`);
  return payload.data || [];
}

export async function createCampaign(campaign) {
  const payload = await campaignRequest("/campaigns", { method: "POST", body: JSON.stringify(campaign) });
  return payload.data;
}

export async function updateCampaign(id, campaign) {
  const payload = await campaignRequest(`/campaigns/${id}`, { method: "PATCH", body: JSON.stringify(campaign) });
  return payload.data;
}

export async function deleteCampaign(id) {
  return campaignRequest(`/campaigns/${id}`, { method: "DELETE" });
}

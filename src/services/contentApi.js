import { getAuthToken } from "./authApi";



const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : "http://localhost:5000/api");

export async function generateContentWithAgent(form, platform = form.platform) {
  const response = await fetch(`${API_BASE_URL}/agents/content/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAuthToken() || ""}`,
    },
    body: JSON.stringify({
      productName: form.productName,
      description: form.productDescription,
      category: "Shoes",
      productImage: form.productImage,
      audienceAgeMin: form.audienceAgeMin,
      audienceAgeMax: form.audienceAgeMax,
      gender: form.gender,
      interests: form.interests,
      colors: form.colors,
      sizes: form.sizes,
      objective: form.objective,
      additionalInstructions: form.additionalInstructions,
      platform,
      tone: form.tone,
      contentType: form.contentType || "Social Media Post",
    }),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.message || "Failed to generate content.");
  }

  return payload.data;
}

export async function generateImageWithAgent(form, platform = form.platform) {
  const response = await fetch(`${API_BASE_URL}/agents/image/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAuthToken() || ""}`,
    },
    body: JSON.stringify({
      productName: form.productName,
      description: form.productDescription,
      audience: `${form.audienceAgeMin}-${form.audienceAgeMax}; ${form.gender}; ${(form.interests || []).join(", ")}`,
      category: "Shoes",
      productImage: form.productImage,
      colors: form.colors,
      sizes: form.sizes,
      platform,
      tone: form.tone,
      contentType: form.contentType,
      size: "1024x1024",
      quality: "high",
      outputFormat: "jpeg",
    }),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.message || "Failed to generate image.");
  }

  return payload.data;
}

export function downloadGeneratedContent(contents) {
  const items = Array.isArray(contents) ? contents : [contents].filter(Boolean);
  if (items.length === 0) return;

  const text = items
    .map((content) =>
      [
        `Platform: ${content.platform}`,
        `Caption:\n${content.caption}`,
        `Hashtags:\n${content.hashtags.join(" ")}`,
        `Call To Action:\n${content.callToAction}`,
      ].join("\n\n")
    )
    .join("\n\n---\n\n");

  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${items[0].productName || "generated-content"}.txt`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadGeneratedImage(image) {
  if (!image?.imageUrl) return;

  const anchor = document.createElement("a");
  anchor.href = image.imageUrl;
  anchor.download = `${image.productName || "generated-ad"}-${image.platform || "image"}.${image.outputFormat || "jpeg"}`;
  anchor.click();
}

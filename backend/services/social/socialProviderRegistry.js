import twitterService from "./twitterService.js";
import { linkedinService } from "./placeholderService.js";
import { facebookService, instagramService } from "./metaService.js";

const providers = {
  twitter: twitterService,
  instagram: instagramService,
  facebook: facebookService,
  linkedin: linkedinService,
};

export function normalizePlatform(platform) {
  const value = String(platform || "").trim().toLowerCase();

  if (value === "x" || value === "twitter" || value === "twitter/x") return "twitter";
  if (value === "instagram") return "instagram";
  if (value === "facebook") return "facebook";
  if (value === "linkedin") return "linkedin";

  return "";
}

export function getSocialProvider(platform) {
  const normalizedPlatform = normalizePlatform(platform);
  const provider = providers[normalizedPlatform];

  if (!provider) {
    const error = new Error("Unsupported social platform.");
    error.statusCode = 400;
    throw error;
  }

  return provider;
}

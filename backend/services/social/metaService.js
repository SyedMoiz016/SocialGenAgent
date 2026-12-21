import crypto from "crypto";
import BaseSocialService from "./BaseSocialService.js";
import OAuthState from "../../models/OAuthState.js";
import SocialAccount from "../../models/SocialAccount.js";
import { encryptToken, hashValue } from "../../utils/tokenEncryption.js";

const FACEBOOK_SCOPES = [
  "public_profile",
  "pages_show_list",
];

const INSTAGRAM_SCOPES = [
  "public_profile",
  "pages_show_list",
  "pages_read_engagement",
  "instagram_basic",
  "instagram_content_publish",
];

function createState() {
  return crypto.randomBytes(32).toString("base64url");
}

class MetaService extends BaseSocialService {
  constructor(platform) {
    super(platform);
  }

  async getAuthorizationUrl({ userId, redirectPath = "/settings/social-accounts" }) {
    this.assertConfigured();

    const state = createState();

    // The OAuth callback cannot receive the normal Authorization bearer header,
    // so the backend stores this short-lived state against the logged-in user.
    await OAuthState.create({
      userId,
      platform: this.platform,
      stateHash: hashValue(state),
      codeVerifier: encryptToken(createState()),
      redirectPath,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const params = new URLSearchParams({
      client_id: process.env.META_APP_ID,
      redirect_uri: this.getCallbackUrl(),
      state,
      response_type: "code",
    });

    // Facebook Login for Business configurations define their own permissions.
    // When META_CONFIG_ID is absent, use the classic Login flow for the
    // smallest initial test permission set defined above.
    if (this.platform === "facebook" && process.env.META_CONFIG_ID?.trim()) {
      params.set("config_id", process.env.META_CONFIG_ID.trim());
    } else {
      params.set("scope", this.getScopes().join(","));
    }

    return `https://www.facebook.com/${this.getGraphVersion()}/dialog/oauth?${params.toString()}`;
  }

  async handleCallback({ code, state }) {
    if (!code || !state) {
      const error = new Error("OAuth code and state are required.");
      error.statusCode = 400;
      throw error;
    }

    const oauthState = await this.consumeOAuthState(state);

    const shortToken = await this.exchangeCodeForShortLivedToken(code);
    const longToken = await this.exchangeForLongLivedToken(shortToken.access_token);
    const pages = await this.getManagedPages(longToken.access_token);

    if (!pages.length) {
      const error = new Error("No Facebook Pages were returned. Select a Page during Meta authorization.");
      error.statusCode = 400;
      throw error;
    }

    const account = this.platform === "instagram"
      ? await this.saveInstagramAccount({ userId: oauthState.userId, pages, userToken: longToken })
      : await this.saveFacebookAccount({ userId: oauthState.userId, pages, userToken: longToken });

    return {
      account,
      redirectPath: oauthState.redirectPath,
    };
  }

  async consumeOAuthState(state) {
    if (!state) {
      const error = new Error("OAuth state is required.");
      error.statusCode = 400;
      throw error;
    }

    const oauthState = await OAuthState.findOne({
      stateHash: hashValue(state),
      platform: this.platform,
    });

    if (!oauthState || oauthState.expiresAt <= new Date()) {
      const error = new Error("Invalid or expired OAuth state.");
      error.statusCode = 400;
      throw error;
    }

    await OAuthState.deleteOne({ _id: oauthState._id });
    return oauthState;
  }

  async saveFacebookAccount({ userId, pages, userToken }) {
    const page = pages[0];

    return SocialAccount.findOneAndUpdate(
      {
        userId,
        platform: "facebook",
        platformUserId: page.id,
      },
      {
        userId,
        platform: "facebook",
        platformUserId: page.id,
        username: page.name || "",
        displayName: page.name || "Facebook Page",
        profileImage: page.picture?.data?.url || "",
        accessToken: encryptToken(page.access_token || userToken.access_token),
        refreshToken: encryptToken(userToken.access_token),
        tokenExpiresAt: userToken.expires_in ? new Date(Date.now() + userToken.expires_in * 1000) : null,
        scopes: this.getScopes(),
        metadata: {
          pageId: page.id,
          pageName: page.name,
          accountType: "facebook_page",
        },
        connected: true,
        connectedAt: new Date(),
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );
  }

  async saveInstagramAccount({ userId, pages, userToken }) {
    const page = pages.find((item) => item.instagram_business_account?.id);

    if (!page) {
      const error = new Error("No Instagram professional account was found. Link an Instagram Business or Creator account to a Facebook Page first.");
      error.statusCode = 400;
      throw error;
    }

    const instagramAccount = page.instagram_business_account;

    return SocialAccount.findOneAndUpdate(
      {
        userId,
        platform: "instagram",
        platformUserId: instagramAccount.id,
      },
      {
        userId,
        platform: "instagram",
        platformUserId: instagramAccount.id,
        username: instagramAccount.username || "",
        displayName: instagramAccount.name || instagramAccount.username || "Instagram Account",
        profileImage: instagramAccount.profile_picture_url || "",
        accessToken: encryptToken(page.access_token || userToken.access_token),
        refreshToken: encryptToken(userToken.access_token),
        tokenExpiresAt: userToken.expires_in ? new Date(Date.now() + userToken.expires_in * 1000) : null,
        scopes: this.getScopes(),
        metadata: {
          pageId: page.id,
          pageName: page.name,
          instagramUserId: instagramAccount.id,
          accountType: "instagram_professional",
        },
        connected: true,
        connectedAt: new Date(),
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );
  }

  async exchangeCodeForShortLivedToken(code) {
    const url = new URL(`https://graph.facebook.com/${this.getGraphVersion()}/oauth/access_token`);
    url.searchParams.set("client_id", process.env.META_APP_ID);
    url.searchParams.set("redirect_uri", this.getCallbackUrl());
    url.searchParams.set("client_secret", process.env.META_APP_SECRET);
    url.searchParams.set("code", code);

    return this.getJson(url);
  }

  async exchangeForLongLivedToken(accessToken) {
    const url = new URL(`https://graph.facebook.com/${this.getGraphVersion()}/oauth/access_token`);
    url.searchParams.set("grant_type", "fb_exchange_token");
    url.searchParams.set("client_id", process.env.META_APP_ID);
    url.searchParams.set("client_secret", process.env.META_APP_SECRET);
    url.searchParams.set("fb_exchange_token", accessToken);

    return this.getJson(url);
  }

  async getManagedPages(accessToken) {
    const url = new URL(`https://graph.facebook.com/${this.getGraphVersion()}/me/accounts`);
    const fields = this.platform === "instagram"
      ? "id,name,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}"
      : "id,name,access_token,picture{url}";
    url.searchParams.set("fields", fields);
    url.searchParams.set("access_token", accessToken);

    const payload = await this.getJson(url);

    // Only pages with both an ID and a Page access token can be connected.
    // This prevents the UI from showing a connected account after an
    // incomplete /me/accounts response.
    return (Array.isArray(payload.data) ? payload.data : [])
      .filter((page) => page?.id && page?.access_token);
  }

  async getJson(url) {
    const response = await fetch(url);
    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      const error = new Error(payload?.error?.message || "Meta API request failed.");
      error.statusCode = response.status;
      throw error;
    }

    return payload;
  }

  async refreshAccessToken() {
    const error = new Error("Meta long-lived tokens cannot be refreshed after expiry through this endpoint. Reconnect the account before expiry.");
    error.statusCode = 400;
    throw error;
  }

  async publishTextPost() {
    const error = new Error(`${this.platform} publishing requires Meta publishing permissions and platform-specific media workflow. Connection is implemented first.`);
    error.statusCode = 501;
    throw error;
  }

  getCallbackUrl() {
    if (this.platform === "instagram") {
      return process.env.INSTAGRAM_CALLBACK_URL || `${process.env.BACKEND_URL || "http://localhost:5000"}/api/social/instagram/callback`;
    }

    return process.env.META_CALLBACK_URL || `${process.env.BACKEND_URL || "http://localhost:5000"}/api/social/facebook/callback`;
  }

  getScopes() {
    return this.platform === "instagram" ? INSTAGRAM_SCOPES : FACEBOOK_SCOPES;
  }

  getGraphVersion() {
    return process.env.META_GRAPH_VERSION || "v21.0";
  }

  assertConfigured() {
    if (!process.env.META_APP_ID || !process.env.META_APP_SECRET) {
      const error = new Error("META_APP_ID and META_APP_SECRET are required for Instagram/Facebook connection.");
      error.statusCode = 500;
      throw error;
    }
  }
}

export const instagramService = new MetaService("instagram");
export const facebookService = new MetaService("facebook");

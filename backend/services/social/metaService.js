import crypto from "crypto";
import { readFile } from "fs/promises";
import { basename, extname } from "path";
import { fileURLToPath } from "url";
import BaseSocialService from "./BaseSocialService.js";
import OAuthState from "../../models/OAuthState.js";
import SocialAccount from "../../models/SocialAccount.js";
import { decryptToken, encryptToken, hashValue } from "../../utils/tokenEncryption.js";

const FACEBOOK_SCOPES = [
  "public_profile",
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_posts",
];

const FACEBOOK_PUBLISHING_SCOPES = [
  "pages_read_engagement",
  "pages_manage_posts",
];

const FACEBOOK_PUBLISHING_TASKS = ["CREATE_CONTENT", "MANAGE"];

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

function sanitizeMessage(message) {
  return String(message || "Unknown Meta OAuth error.")
    .replace(/(access_token|client_secret|code|state)=[^&\s]+/gi, "$1=[redacted]")
    .slice(0, 300);
}

function logMetaStage(stage, details = {}) {
  console.info(`[meta.oauth] ${stage}`, details);
}

function normalizePageTasks(tasks) {
  return Array.isArray(tasks)
    ? [...new Set(tasks.map((task) => String(task || "").trim().toUpperCase()).filter(Boolean))]
    : [];
}

function getFacebookConnectionState({ scopes, pageTasks, pageAccessToken, tokenExpiresAt }) {
  const missingScopes = FACEBOOK_PUBLISHING_SCOPES.filter((scope) => !scopes.includes(scope));
  const hasPublishingTask = pageTasks.some((task) => FACEBOOK_PUBLISHING_TASKS.includes(task));
  const tokenExpired = tokenExpiresAt && tokenExpiresAt <= new Date();

  if (tokenExpired) return { status: "token_expired", missingScopes, publishingReady: false };
  if (!pageAccessToken) return { status: "reconnect_required", missingScopes, publishingReady: false };
  if (missingScopes.length || !hasPublishingTask) {
    return { status: "connected_missing_permissions", missingScopes, publishingReady: false };
  }
  return { status: "ready_to_publish", missingScopes: [], publishingReady: true };
}

function getMetaAppId() {
  return String(process.env.FACEBOOK_APP_ID || process.env.META_APP_ID || "").trim();
}

function getMetaAppSecret() {
  return String(process.env.FACEBOOK_APP_SECRET || process.env.META_APP_SECRET || "").trim();
}

function getFacebookConfigId() {
  return String(process.env.FACEBOOK_CONFIG_ID || process.env.META_CONFIG_ID || "").trim();
}

function isProductionEnvironment() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
}

function getBackendBaseUrl() {
  const configuredUrl = String(process.env.BACKEND_URL || "").trim().replace(/\/+$/, "");
  if (configuredUrl) return configuredUrl;

  if (isProductionEnvironment()) {
    const error = new Error("BACKEND_URL or an explicit Meta callback URL is required in production.");
    error.statusCode = 500;
    throw error;
  }

  return "http://localhost:5000";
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
      client_id: getMetaAppId(),
      redirect_uri: this.getCallbackUrl(),
      state,
      response_type: "code",
    });

    // Facebook Login for Business configurations define their own permissions.
    // When META_CONFIG_ID is absent, use the classic Login flow for the
    // smallest initial test permission set defined above.
    if (this.platform === "facebook" && getFacebookConfigId()) {
      params.set("config_id", getFacebookConfigId());
    } else {
      params.set("scope", this.getScopes().join(","));
    }

    return `https://www.facebook.com/${this.getGraphVersion()}/dialog/oauth?${params.toString()}`;
  }

  async handleCallback({ code, state }) {
    let stage = "oauth_state_validation";

    try {
      logMetaStage("oauth_state_validation_started", { platform: this.platform });

      if (!code || !state) {
        const error = new Error("OAuth code and state are required.");
        error.statusCode = 400;
        throw error;
      }

      const oauthState = await this.consumeOAuthState(state);
      logMetaStage("oauth_state_validation_succeeded", { platform: this.platform });

      stage = "authorization_code_exchange";
      logMetaStage("authorization_code_exchange_started", { platform: this.platform });
      const shortToken = await this.exchangeCodeForShortLivedToken(code);
      logMetaStage("authorization_code_exchange_succeeded", {
        platform: this.platform,
        accessTokenReceived: Boolean(shortToken?.access_token),
      });
      if (!shortToken?.access_token) {
        const error = new Error("Meta did not return an access token after authorization code exchange.");
        error.statusCode = 502;
        throw error;
      }

      stage = "long_lived_token_exchange";
      const longToken = await this.exchangeForLongLivedToken(shortToken.access_token);
      logMetaStage("long_lived_token_exchange_succeeded", {
        platform: this.platform,
        accessTokenReceived: Boolean(longToken?.access_token),
      });
      if (!longToken?.access_token) {
        const error = new Error("Meta did not return a long-lived access token.");
        error.statusCode = 502;
        throw error;
      }

      stage = "granted_permissions_fetch";
      const grantedPermissions = await this.getGrantedPermissions(longToken.access_token);

      stage = "managed_pages_fetch";
      const pages = await this.getManagedPages(longToken.access_token);

      if (!pages.length) {
        const error = new Error("No Facebook Pages with Page access tokens were returned.");
        error.statusCode = 400;
        throw error;
      }

      stage = "token_encryption_and_mongodb_save";
      const scopes = grantedPermissions.length
        ? grantedPermissions
          .filter((permission) => permission.status === "granted")
          .map((permission) => permission.permission)
        : [];

      const account = this.platform === "instagram"
        ? await this.saveInstagramAccount({ userId: oauthState.userId, pages, userToken: longToken, scopes })
        : await this.saveFacebookAccount({ userId: oauthState.userId, pages, userToken: longToken, scopes });

      logMetaStage("mongodb_save_succeeded", { platform: this.platform, accountSaved: Boolean(account?._id) });

      return {
        account,
        redirectPath: oauthState.redirectPath,
      };
    } catch (error) {
      error.oauthStage = error.oauthStage || stage;
      logMetaStage("oauth_stage_failed", {
        platform: this.platform,
        stage: error.oauthStage,
        statusCode: error.statusCode || 500,
        message: sanitizeMessage(error.message),
      });
      throw error;
    }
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

  async saveFacebookAccount({ userId, pages, userToken, scopes = this.getScopes() }) {
    const page = pages[0];
    const grantedScopes = [...new Set(scopes.map((scope) => String(scope || "").trim()).filter(Boolean))];
    const pageTasks = normalizePageTasks(page?.tasks);
    const tokenExpiresAt = userToken.expires_in ? new Date(Date.now() + userToken.expires_in * 1000) : null;
    const connectionState = getFacebookConnectionState({
      scopes: grantedScopes,
      pageTasks,
      pageAccessToken: page?.access_token,
      tokenExpiresAt,
    });

    logMetaStage("token_encryption_started", {
      platform: "facebook",
      pageAccessTokenAvailable: Boolean(page?.access_token),
      userAccessTokenAvailable: Boolean(userToken?.access_token),
    });
    const encryptedPageToken = encryptToken(page.access_token);
    const encryptedUserToken = encryptToken(userToken.access_token);
    logMetaStage("token_encryption_succeeded", { platform: "facebook" });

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
        accessToken: encryptedPageToken,
        refreshToken: encryptedUserToken,
        tokenExpiresAt,
        scopes: grantedScopes,
        connectionStatus: connectionState.status,
        publishingReady: connectionState.publishingReady,
        missingScopes: connectionState.missingScopes,
        pageTasks,
        metadata: {
          pageId: page.id,
          pageName: page.name,
          pageTasks,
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

  async saveInstagramAccount({ userId, pages, userToken, scopes = this.getScopes() }) {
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
        scopes,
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
    url.searchParams.set("client_id", getMetaAppId());
    url.searchParams.set("redirect_uri", this.getCallbackUrl());
    url.searchParams.set("client_secret", getMetaAppSecret());
    url.searchParams.set("code", code);

    return this.getJson(url, "authorization_code_exchange");
  }

  async exchangeForLongLivedToken(accessToken) {
    const url = new URL(`https://graph.facebook.com/${this.getGraphVersion()}/oauth/access_token`);
    url.searchParams.set("grant_type", "fb_exchange_token");
    url.searchParams.set("client_id", getMetaAppId());
    url.searchParams.set("client_secret", getMetaAppSecret());
    url.searchParams.set("fb_exchange_token", accessToken);

    return this.getJson(url, "long_lived_token_exchange");
  }

  async getGrantedPermissions(accessToken) {
    const url = new URL(`https://graph.facebook.com/${this.getGraphVersion()}/me/permissions`);
    url.searchParams.set("access_token", accessToken);

    try {
      const payload = await this.getJson(url, "granted_permissions_fetch");
      const permissions = Array.isArray(payload.data)
        ? payload.data
          .filter((item) => item?.permission && item?.status)
          .map((item) => ({ permission: item.permission, status: item.status }))
        : [];

      logMetaStage("granted_permissions_received", {
        platform: this.platform,
        permissions: permissions.map((item) => `${item.permission}:${item.status}`),
      });
      return permissions;
    } catch (error) {
      // Permission introspection is diagnostic. Do not fail an otherwise
      // valid Page connection solely because this optional request failed.
      logMetaStage("granted_permissions_failed", {
        platform: this.platform,
        message: sanitizeMessage(error.message),
      });
      return [];
    }
  }

  async getManagedPages(accessToken) {
    const url = new URL(`https://graph.facebook.com/${this.getGraphVersion()}/me/accounts`);
    const fields = this.platform === "instagram"
      ? "id,name,access_token,tasks,picture{url},instagram_business_account{id,username,name,profile_picture_url}"
      : "id,name,access_token,tasks,picture{url}";
    url.searchParams.set("fields", fields);
    url.searchParams.set("access_token", accessToken);

    const payload = await this.getJson(url, "managed_pages_fetch");

    // Only pages with both an ID and a Page access token can be connected.
    // This prevents the UI from showing a connected account after an
    // incomplete /me/accounts response.
    const returnedPages = Array.isArray(payload.data) ? payload.data : [];
    const usablePages = returnedPages.filter((page) => page?.id && page?.access_token);
    logMetaStage("managed_pages_received", {
      platform: this.platform,
      returnedCount: returnedPages.length,
      usableCount: usablePages.length,
      pageAccessTokenAvailable: usablePages.length > 0,
      pageTaskCounts: usablePages.map((page) => normalizePageTasks(page.tasks).length),
    });
    return usablePages;
  }

  async getJson(url, stage) {
    const response = await fetch(url);
    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      logMetaStage("graph_api_failed", {
        platform: this.platform,
        stage,
        httpStatus: response.status,
        graphErrorCode: payload?.error?.code || "unknown",
        message: sanitizeMessage(payload?.error?.message),
      });
      const error = new Error(payload?.error?.message || "Meta API request failed.");
      error.statusCode = response.status;
      throw error;
    }

    return payload;
  }

  async refreshAccessToken() {
    const error = new Error("Facebook Page tokens cannot be refreshed here after expiry. Reconnect the Facebook Page.");
    error.statusCode = 401;
    error.code = "FACEBOOK_TOKEN_EXPIRED";
    throw error;
  }

  async publishTextPost({ account, text, mediaUrl = "" }) {
    if (this.platform !== "facebook") {
      const error = new Error("Instagram publishing requires an Instagram-specific media workflow.");
      error.statusCode = 501;
      throw error;
    }

    const message = String(text || "").trim();
    if (!message) {
      const error = new Error("Post text is required.");
      error.statusCode = 400;
      throw error;
    }

    const missingScopes = FACEBOOK_PUBLISHING_SCOPES.filter((scope) => !account.scopes?.includes(scope));
    if (missingScopes.length) {
      const error = new Error(`Reconnect Facebook and grant ${missingScopes.join(" and ")} before publishing.`);
      error.statusCode = 403;
      error.code = "FACEBOOK_PUBLISHING_PERMISSIONS_REQUIRED";
      throw error;
    }

    const pageTasks = normalizePageTasks(account.pageTasks || account.metadata?.pageTasks);
    if (!pageTasks.some((task) => FACEBOOK_PUBLISHING_TASKS.includes(task))) {
      const error = new Error("The connected Facebook Page does not have CREATE_CONTENT access. Reconnect the Page and grant publishing access.");
      error.statusCode = 403;
      error.code = "FACEBOOK_PAGE_PUBLISHING_TASK_REQUIRED";
      throw error;
    }

    if (account.tokenExpiresAt && account.tokenExpiresAt <= new Date()) {
      const error = new Error("The Facebook Page access token has expired. Reconnect Facebook before publishing.");
      error.statusCode = 401;
      error.code = "FACEBOOK_TOKEN_EXPIRED";
      throw error;
    }

    const pageId = account.metadata?.pageId || account.platformUserId;
    const pageAccessToken = decryptToken(account.accessToken);
    if (!pageId || !pageAccessToken) {
      const error = new Error("The connected Facebook Page is missing a usable Page access token. Reconnect Facebook.");
      error.statusCode = 401;
      throw error;
    }

    const result = mediaUrl
      ? await this.publishFacebookPhoto({ pageId, pageAccessToken, caption: message, mediaUrl })
      : await this.postGraphForm(`/${encodeURIComponent(pageId)}/feed`, { message }, pageAccessToken, "facebook_feed_publish");

    const platformPostId = result?.id || result?.post_id;
    if (!platformPostId) {
      const error = new Error("Facebook did not return a post ID after publishing.");
      error.statusCode = 502;
      throw error;
    }

    return { platformPostId, raw: result };
  }

  async publishFacebookPhoto({ pageId, pageAccessToken, caption, mediaUrl }) {
    const endpoint = `/${encodeURIComponent(pageId)}/photos`;
    if (/^https?:\/\//i.test(mediaUrl)) {
      return this.postGraphForm(endpoint, {
        url: mediaUrl,
        caption,
        published: "true",
      }, pageAccessToken, "facebook_photo_publish");
    }

    const { buffer, mimeType, filename } = await this.readLocalImage(mediaUrl);
    const form = new FormData();
    form.append("access_token", pageAccessToken);
    form.append("caption", caption);
    form.append("published", "true");
    form.append("source", new Blob([buffer], { type: mimeType }), filename);

    return this.postGraphMultipart(endpoint, form, "facebook_photo_upload");
  }

  async readLocalImage(mediaUrl) {
    let filePath = mediaUrl;
    if (/^file:\/\//i.test(mediaUrl)) filePath = fileURLToPath(mediaUrl);

    if (/^data:image\//i.test(mediaUrl)) {
      const match = mediaUrl.match(/^data:(image\/[\w.+-]+);base64,(.+)$/i);
      if (!match) {
        const error = new Error("The supplied image data is invalid.");
        error.statusCode = 400;
        throw error;
      }
      return {
        buffer: Buffer.from(match[2], "base64"),
        mimeType: match[1],
        filename: `socialgen-image.${match[1].split("/")[1].replace("jpeg", "jpg")}`,
      };
    }

    if (/^[a-z]+:\/\//i.test(mediaUrl)) {
      const error = new Error("Facebook photo publishing requires an accessible http(s) image URL or a server-side image file.");
      error.statusCode = 400;
      throw error;
    }

    const buffer = await readFile(filePath).catch(() => null);
    if (!buffer) {
      const error = new Error("The image file could not be read by the backend.");
      error.statusCode = 400;
      throw error;
    }

    const extension = extname(filePath).toLowerCase();
    const mimeTypes = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };
    if (!mimeTypes[extension]) {
      const error = new Error("Facebook photo publishing supports JPG, PNG, WEBP, or GIF images.");
      error.statusCode = 400;
      throw error;
    }

    return { buffer, mimeType: mimeTypes[extension], filename: basename(filePath) };
  }

  async postGraphForm(path, fields, accessToken, stage) {
    const body = new URLSearchParams({ ...fields, access_token: accessToken });
    const response = await fetch(`https://graph.facebook.com/${this.getGraphVersion()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    return this.parseGraphResponse(response, stage);
  }

  async postGraphMultipart(path, form, stage) {
    const response = await fetch(`https://graph.facebook.com/${this.getGraphVersion()}${path}`, {
      method: "POST",
      body: form,
    });
    return this.parseGraphResponse(response, stage);
  }

  async parseGraphResponse(response, stage) {
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      logMetaStage("graph_api_failed", {
        platform: this.platform,
        stage,
        httpStatus: response.status,
        graphErrorCode: payload?.error?.code || "unknown",
        message: sanitizeMessage(payload?.error?.message),
      });
      const error = new Error(payload?.error?.message || "Facebook publishing failed.");
      error.statusCode = response.status;
      error.code = payload?.error?.code;
      throw error;
    }
    return payload;
  }

  getCallbackUrl() {
    if (this.platform === "instagram") {
      return process.env.INSTAGRAM_CALLBACK_URL || `${getBackendBaseUrl()}/api/social/instagram/callback`;
    }

    const explicitFacebookCallback = process.env.FACEBOOK_CALLBACK_URL ||
      (!isProductionEnvironment() ? process.env.META_CALLBACK_URL : "");

    return explicitFacebookCallback || `${getBackendBaseUrl()}/api/social/facebook/callback`;
  }

  getScopes() {
    if (this.platform === "instagram") return INSTAGRAM_SCOPES;

    const configuredScopes = String(process.env.META_FACEBOOK_SCOPES || "")
      .split(",")
      .map((scope) => scope.trim())
      .filter(Boolean);

    return configuredScopes.length ? [...new Set(configuredScopes)] : FACEBOOK_SCOPES;
  }

  getGraphVersion() {
    return process.env.META_GRAPH_VERSION || "v21.0";
  }

  assertConfigured() {
    if (!getMetaAppId() || !getMetaAppSecret()) {
      const error = new Error("FACEBOOK_APP_ID/FACEBOOK_APP_SECRET or META_APP_ID/META_APP_SECRET are required for Instagram/Facebook connection.");
      error.statusCode = 500;
      throw error;
    }
  }
}

export const instagramService = new MetaService("instagram");
export const facebookService = new MetaService("facebook");

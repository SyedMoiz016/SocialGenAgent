import crypto from "crypto";
import BaseSocialService from "./BaseSocialService.js";
import OAuthState from "../../models/OAuthState.js";
import SocialAccount from "../../models/SocialAccount.js";
import { decryptToken, encryptToken, hashValue } from "../../utils/tokenEncryption.js";

const DEFAULT_SCOPES = ["tweet.read", "tweet.write", "users.read", "offline.access"];

function base64Url(buffer) {
  return buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

class TwitterService extends BaseSocialService {
  constructor() {
    super("twitter");
  }

  async getAuthorizationUrl({ userId, redirectPath = "/settings/social-accounts" }) {
    this.assertConfigured();

    const state = base64Url(crypto.randomBytes(32));
    const codeVerifier = base64Url(crypto.randomBytes(64));
    const codeChallenge = base64Url(crypto.createHash("sha256").update(codeVerifier).digest());

    await OAuthState.create({
      userId,
      platform: this.platform,
      stateHash: hashValue(state),
      codeVerifier: encryptToken(codeVerifier),
      redirectPath,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const params = new URLSearchParams({
      response_type: "code",
      client_id: process.env.X_CLIENT_ID,
      redirect_uri: this.getCallbackUrl(),
      scope: DEFAULT_SCOPES.join(" "),
      state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });

    return `https://x.com/i/oauth2/authorize?${params.toString()}`;
  }

  async handleCallback({ code, state }) {
    if (!code || !state) {
      const error = new Error("OAuth code and state are required.");
      error.statusCode = 400;
      throw error;
    }

    const oauthState = await this.consumeOAuthState(state);

    const tokenSet = await this.exchangeCodeForTokens({
      code,
      codeVerifier: decryptToken(oauthState.codeVerifier),
    });
    const profile = await this.getProfile(tokenSet.access_token);
    const scopes = String(tokenSet.scope || DEFAULT_SCOPES.join(" ")).split(/\s+/).filter(Boolean);

    const account = await SocialAccount.findOneAndUpdate(
      {
        userId: oauthState.userId,
        platform: this.platform,
        platformUserId: profile.id,
      },
      {
        userId: oauthState.userId,
        platform: this.platform,
        platformUserId: profile.id,
        username: profile.username || "",
        displayName: profile.name || profile.username || "",
        profileImage: profile.profile_image_url || "",
        accessToken: encryptToken(tokenSet.access_token),
        refreshToken: encryptToken(tokenSet.refresh_token || ""),
        tokenExpiresAt: tokenSet.expires_in ? new Date(Date.now() + tokenSet.expires_in * 1000) : null,
        scopes,
        connected: true,
        connectedAt: new Date(),
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );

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
    }).select("+codeVerifier");

    if (!oauthState || oauthState.expiresAt <= new Date()) {
      const error = new Error("Invalid or expired OAuth state.");
      error.statusCode = 400;
      throw error;
    }

    await OAuthState.deleteOne({ _id: oauthState._id });
    return oauthState;
  }

  async refreshAccessToken(account) {
    this.assertConfigured();

    const refreshToken = decryptToken(account.refreshToken);
    if (!refreshToken) {
      const error = new Error("Refresh token is not available for this account.");
      error.statusCode = 400;
      throw error;
    }

    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: process.env.X_CLIENT_ID,
    });

    const tokenSet = await this.postTokenRequest(body);

    account.accessToken = encryptToken(tokenSet.access_token);
    account.refreshToken = encryptToken(tokenSet.refresh_token || refreshToken);
    account.tokenExpiresAt = tokenSet.expires_in ? new Date(Date.now() + tokenSet.expires_in * 1000) : null;
    account.connected = true;
    await account.save();

    return account;
  }

  async getProfile(accessToken) {
    const response = await fetch("https://api.x.com/2/users/me?user.fields=profile_image_url,username,name", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(payload?.detail || payload?.title || "Failed to fetch X profile.");
      error.statusCode = response.status;
      throw error;
    }

    return payload?.data;
  }

  async publishTextPost({ account, text }) {
    if (!text || !String(text).trim()) {
      const error = new Error("Post text is required.");
      error.statusCode = 400;
      throw error;
    }

    const response = await fetch("https://api.x.com/2/tweets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${decryptToken(account.accessToken)}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: String(text).slice(0, 280),
      }),
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(payload?.detail || payload?.title || "Failed to publish X post.");
      error.statusCode = response.status;
      throw error;
    }

    return {
      platformPostId: payload?.data?.id,
      raw: payload,
    };
  }

  async exchangeCodeForTokens({ code, codeVerifier }) {
    const body = new URLSearchParams({
      code,
      grant_type: "authorization_code",
      client_id: process.env.X_CLIENT_ID,
      redirect_uri: this.getCallbackUrl(),
      code_verifier: codeVerifier,
    });

    return this.postTokenRequest(body);
  }

  async postTokenRequest(body) {
    const headers = {
      "Content-Type": "application/x-www-form-urlencoded",
    };

    if (process.env.X_CLIENT_SECRET) {
      headers.Authorization = `Basic ${Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString("base64")}`;
    }

    const response = await fetch("https://api.x.com/2/oauth2/token", {
      method: "POST",
      headers,
      body,
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(payload?.error_description || payload?.error || "X token request failed.");
      error.statusCode = response.status;
      throw error;
    }

    return payload;
  }

  getCallbackUrl() {
    return process.env.X_CALLBACK_URL || `${process.env.BACKEND_URL || "http://localhost:5000"}/api/social/twitter/callback`;
  }

  assertConfigured() {
    if (!process.env.X_CLIENT_ID) {
      const error = new Error("X_CLIENT_ID is not configured.");
      error.statusCode = 500;
      throw error;
    }
  }
}

export default new TwitterService();

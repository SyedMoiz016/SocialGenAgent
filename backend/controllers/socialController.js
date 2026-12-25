import Content from "../models/Content.js";
import ScheduledPost from "../models/ScheduledPost.js";
import SocialAccount from "../models/SocialAccount.js";
import { getSocialProvider, normalizePlatform } from "../services/social/socialProviderRegistry.js";
import { publishPost } from "../services/social/socialPublisher.js";
import { buildPostText } from "../utils/postText.js";

const SAFE_REDIRECT_PATHS = new Set(["/settings/social-accounts"]);

function getFrontendUrl() {
  const configuredUrl = String(process.env.FRONTEND_URL || "").trim().replace(/\/+$/, "");
  if (configuredUrl) return configuredUrl;

  if (process.env.NODE_ENV === "production" || process.env.VERCEL === "1") {
    return "https://social-gen-agent-five.vercel.app";
  }

  return "http://localhost:5173";
}

function buildFrontendRedirect(path, params) {
  const safePath = SAFE_REDIRECT_PATHS.has(path) ? path : "/settings/social-accounts";
  const url = new URL(safePath, getFrontendUrl());

  Object.entries(params).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });

  return url.toString();
}

function toSafeAccount(account) {
  return typeof account.toSafeJSON === "function" ? account.toSafeJSON() : {
    _id: account._id,
    platform: account.platform,
    username: account.username,
    displayName: account.displayName,
    profileImage: account.profileImage,
    connected: account.connected,
    connectedAt: account.connectedAt,
    updatedAt: account.updatedAt,
    connectionStatus: account.connectionStatus,
    publishingReady: account.publishingReady,
    missingScopes: account.missingScopes || [],
    pageTasks: account.pageTasks || [],
    tokenExpiresAt: account.tokenExpiresAt || null,
  };
}

export async function getAccounts(req, res, next) {
  try {
    const accounts = await SocialAccount.find({ userId: req.user._id, connected: true }).sort({ connectedAt: -1 });

    res.status(200).json({
      success: true,
      count: accounts.length,
      data: accounts.map(toSafeAccount),
    });
  } catch (error) {
    next(error);
  }
}

export async function connectPlatform(req, res, next) {
  try {
    const platform = normalizePlatform(req.params.platform);
    const provider = getSocialProvider(platform);
    const authorizationUrl = await provider.getAuthorizationUrl({
      userId: req.user._id,
      redirectPath: "/settings/social-accounts",
    });

    res.status(200).json({
      success: true,
      authorizationUrl,
    });
  } catch (error) {
    next(error);
  }
}

export async function handlePlatformCallback(req, res) {
  const platform = normalizePlatform(req.params.platform);

  try {
    console.info("[social.oauth] callback_received", {
      platform,
      hasCode: Boolean(req.query.code),
      hasState: Boolean(req.query.state),
      hasProviderError: Boolean(req.query.error),
    });
    const provider = getSocialProvider(platform);

    if (req.query.error) {
      // Meta/X may redirect here without a code when the user denies access.
      // Consume the same one-time state so a forged denial cannot be treated
      // as a valid OAuth flow and the state cannot be replayed later.
      await provider.consumeOAuthState(req.query.state);

      return res.redirect(buildFrontendRedirect("/settings/social-accounts", {
        error: `${platform}_connection_denied`,
      }));
    }

    const { redirectPath } = await provider.handleCallback({
      code: req.query.code,
      state: req.query.state,
    });

    return res.redirect(buildFrontendRedirect(redirectPath, {
      connected: platform,
    }));
  } catch (error) {
    console.error("[social.oauth] callback_failed", {
      platform,
      stage: error.oauthStage || "controller_or_provider_setup",
      statusCode: error.statusCode || 500,
      message: String(error.message || "Unknown OAuth error.")
        .replace(/(access_token|client_secret|code|state)=[^&\s]+/gi, "$1=[redacted]")
        .slice(0, 300),
    });
    return res.redirect(buildFrontendRedirect("/settings/social-accounts", {
      error: `${platform || "social"}_connection_failed`,
    }));
  }
}

export async function disconnectAccount(req, res, next) {
  try {
    const account = await SocialAccount.findOneAndUpdate(
      {
        _id: req.params.accountId,
        userId: req.user._id,
      },
      {
        $set: {
          connected: false,
          accessToken: "",
          refreshToken: "",
          tokenExpiresAt: null,
        },
      },
      {
        new: true,
      }
    );

    if (!account) {
      const error = new Error("Social account not found.");
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      message: "Social account disconnected.",
      data: toSafeAccount(account),
    });
  } catch (error) {
    next(error);
  }
}

export async function refreshAccount(req, res, next) {
  try {
    const account = await SocialAccount.findOne({
      _id: req.params.accountId,
      userId: req.user._id,
      connected: true,
    }).select("+accessToken +refreshToken");

    if (!account) {
      const error = new Error("Social account not found.");
      error.statusCode = 404;
      throw error;
    }

    const provider = getSocialProvider(account.platform);
    const refreshedAccount = await provider.refreshAccessToken(account);

    res.status(200).json({
      success: true,
      message: "Social account refreshed.",
      data: toSafeAccount(refreshedAccount),
    });
  } catch (error) {
    next(error);
  }
}

export async function publishNow(req, res, next) {
  try {
    const { socialAccountId, contentId, text, caption, hashtags, callToAction, mediaUrl } = req.body;

    if (!socialAccountId) {
      const error = new Error("socialAccountId is required.");
      error.statusCode = 400;
      throw error;
    }

    const content = contentId ? await Content.findOne({
      _id: contentId,
      $or: [{ userId: req.user._id }, { userId: null }],
    }) : null;
    const postText = buildPostText({ text, caption, hashtags, callToAction, content });

    if (!postText) {
      const error = new Error("Post text is required.");
      error.statusCode = 400;
      throw error;
    }

    const result = await publishPost({
      userId: req.user._id,
      socialAccountId,
      contentId: content?._id || null,
      text: postText,
      mediaUrl: mediaUrl || "",
    });

    res.status(201).json({
      success: true,
      message: "Post published successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function schedulePost(req, res, next) {
  try {
    const { socialAccountId, contentId, text, caption, hashtags, callToAction, mediaUrl, scheduledAt } = req.body;

    if (!socialAccountId || !scheduledAt) {
      const error = new Error("socialAccountId and scheduledAt are required.");
      error.statusCode = 400;
      throw error;
    }

    const scheduledDate = new Date(scheduledAt);
    if (Number.isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
      const error = new Error("scheduledAt must be a valid future date.");
      error.statusCode = 400;
      throw error;
    }

    const account = await SocialAccount.findOne({
      _id: socialAccountId,
      userId: req.user._id,
      connected: true,
    });

    if (!account) {
      const error = new Error("Connected social account was not found for this user.");
      error.statusCode = 404;
      throw error;
    }

    const content = contentId ? await Content.findOne({
      _id: contentId,
      $or: [{ userId: req.user._id }, { userId: null }],
    }) : null;
    const postText = buildPostText({ text, caption, hashtags, callToAction, content });

    if (!postText) {
      const error = new Error("Post text is required.");
      error.statusCode = 400;
      throw error;
    }

    const scheduledPost = await ScheduledPost.create({
      userId: req.user._id,
      socialAccountId: account._id,
      contentId: content?._id || null,
      platform: account.platform,
      text: postText,
      mediaUrl: mediaUrl || "",
      scheduledAt: scheduledDate,
      status: "scheduled",
    });

    res.status(201).json({
      success: true,
      message: "Post scheduled successfully.",
      data: scheduledPost,
    });
  } catch (error) {
    next(error);
  }
}

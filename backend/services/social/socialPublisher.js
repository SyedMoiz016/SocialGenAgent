import SocialAccount from "../../models/SocialAccount.js";
import ScheduledPost from "../../models/ScheduledPost.js";
import { getSocialProvider } from "./socialProviderRegistry.js";

export async function publishPost({ userId, socialAccountId, contentId = null, text, mediaUrl = "" }) {
  const account = await SocialAccount.findOne({
    _id: socialAccountId,
    userId,
    connected: true,
  }).select("+accessToken +refreshToken +metadata");

  if (!account) {
    const error = new Error("Connected social account was not found for this user.");
    error.statusCode = 404;
    throw error;
  }

  const provider = getSocialProvider(account.platform);

  if (account.tokenExpiresAt && account.tokenExpiresAt <= new Date() && account.refreshToken) {
    await provider.refreshAccessToken(account);
  }

  const publishResult = await provider.publishTextPost({
    account,
    text,
    mediaUrl,
  });

  const publishedPost = await ScheduledPost.create({
    userId,
    socialAccountId: account._id,
    contentId,
    platform: account.platform,
    text,
    mediaUrl,
    scheduledAt: new Date(),
    status: "published",
    platformPostId: publishResult.platformPostId || "",
    publishedAt: new Date(),
  });

  return {
    scheduledPostId: publishedPost._id,
    platform: account.platform,
    platformPostId: publishResult.platformPostId || "",
    status: "published",
  };
}

export async function publishScheduledPost(post) {
  const account = await SocialAccount.findOne({
    _id: post.socialAccountId,
    userId: post.userId,
    connected: true,
  }).select("+accessToken +refreshToken +metadata");

  if (!account) {
    const error = new Error("Connected social account was not found for this scheduled post.");
    error.statusCode = 404;
    throw error;
  }

  const provider = getSocialProvider(account.platform);

  if (account.tokenExpiresAt && account.tokenExpiresAt <= new Date() && account.refreshToken) {
    await provider.refreshAccessToken(account);
  }

  const publishResult = await provider.publishTextPost({
    account,
    text: post.text,
    mediaUrl: post.mediaUrl,
  });

  return {
    platformPostId: publishResult.platformPostId || "",
  };
}

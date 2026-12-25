import mongoose from "mongoose";
import Campaign from "../models/Campaign.js";
import Content from "../models/Content.js";
import ScheduledPost from "../models/ScheduledPost.js";
import SocialAccount from "../models/SocialAccount.js";
import { getPeakHours, SCHEDULER_TIMEZONE } from "../services/peakHoursService.js";
import { processDueScheduledPosts } from "../services/schedulerService.js";
import { buildPostText } from "../utils/postText.js";

const ACTIVE_STATUSES = ["scheduled", "publishing"];
const EDITABLE_STATUSES = ["draft", "scheduled", "failed"];
const PLATFORM_NAMES = new Set(["facebook", "instagram", "linkedin", "twitter", "x"]);

function normalizePlatform(value) {
  const platform = String(value || "").trim().toLowerCase();
  return platform === "x" ? "twitter" : platform;
}

function cleanError(error) {
  return String(error?.message || "Scheduler request failed.").slice(0, 300);
}

function parseObjectId(value, label) {
  if (!value) return null;
  if (!mongoose.isValidObjectId(value)) {
    const error = new Error(`${label} is invalid.`);
    error.statusCode = 400;
    throw error;
  }
  return value;
}

function parseFutureDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime()) || date <= new Date()) {
    const error = new Error("scheduledAt must be a valid future date.");
    error.statusCode = 400;
    throw error;
  }
  return date;
}

function dateAtPakistanHour(dateValue, hour) {
  const date = String(dateValue || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(hour) || hour < 0 || hour > 23) {
    const error = new Error("A valid calendar date and recommended hour are required.");
    error.statusCode = 400;
    throw error;
  }
  return parseFutureDate(`${date}T${String(hour).padStart(2, "0")}:00:00+05:00`);
}

async function resolveReferences({ userId, contentId, campaignId, socialAccountId, platform }) {
  const safeCampaignId = parseObjectId(campaignId, "Campaign id");
  const safeContentId = parseObjectId(contentId, "Content id");
  const safeSocialAccountId = parseObjectId(socialAccountId, "Social account id");
  const campaign = safeCampaignId ? await Campaign.findOne({ _id: safeCampaignId, userId }) : null;
  if (campaignId && !campaign) {
    const error = new Error("Campaign was not found for this user.");
    error.statusCode = 404;
    throw error;
  }

  const effectiveContentId = safeContentId || campaign?.contentId || campaign?.contentIds?.[0];
  const content = effectiveContentId
    ? await Content.findOne({ _id: effectiveContentId, $or: [{ userId }, { userId: null }] })
    : null;
  if (effectiveContentId && !content) {
    const error = new Error("Content was not found for this user.");
    error.statusCode = 404;
    throw error;
  }

  const account = socialAccountId
    ? await SocialAccount.findOne({ _id: safeSocialAccountId, userId, connected: true })
    : null;
  if (socialAccountId && !account) {
    const error = new Error("Connected social account was not found for this user.");
    error.statusCode = 404;
    throw error;
  }

  const normalizedPlatform = normalizePlatform(account?.platform || platform || content?.platform || campaign?.platforms?.[0]);
  if (!PLATFORM_NAMES.has(normalizedPlatform)) {
    const error = new Error("Select a supported social media platform.");
    error.statusCode = 400;
    throw error;
  }

  return { content, campaign, account, platform: normalizedPlatform };
}

function campaignImageForPlatform(campaign, platform) {
  const match = campaign?.generatedImages?.find((image) => normalizePlatform(image.platform) === platform && image.imageUrl);
  return match?.imageUrl || campaign?.generatedImageUrl || "";
}

function toSchedulingPost(content, campaign) {
  const platform = normalizePlatform(content?.platform || campaign?.platforms?.[0] || "instagram");
  return {
    contentId: content?._id || content?.id || campaign?.contentId || null,
    platform,
    productName: content?.productName || campaign?.productName || "",
    caption: content?.caption || campaign?.caption || "",
    hashtags: Array.isArray(content?.hashtags) ? content.hashtags : (campaign?.hashtags || []),
    callToAction: content?.callToAction || campaign?.callToAction || "",
    marketingDescription: content?.productDescription || campaign?.description || campaign?.productDescription || "",
    imageUrl: campaignImageForPlatform(campaign, platform) || content?.generatedImageUrl || content?.imageUrl || content?.productImage || "",
  };
}

async function ensureNoConflict({ userId, socialAccountId, scheduledAt, excludeId = null }) {
  if (!socialAccountId) return;
  const windowStart = new Date(scheduledAt.getTime() - 30 * 60 * 1000);
  const windowEnd = new Date(scheduledAt.getTime() + 30 * 60 * 1000);
  const filter = {
    userId,
    socialAccountId,
    status: { $in: ACTIVE_STATUSES },
    scheduledAt: { $gte: windowStart, $lte: windowEnd },
  };
  if (excludeId) filter._id = { $ne: excludeId };
  const conflict = await ScheduledPost.findOne(filter).select("_id scheduledAt").lean();
  if (conflict) {
    const error = new Error("This account already has a scheduled post within 30 minutes of that time.");
    error.statusCode = 409;
    throw error;
  }
}

export async function listScheduledPosts(req, res, next) {
  try {
    const filter = { userId: req.user._id };
    if (req.query.from || req.query.to) {
      filter.scheduledAt = {};
      if (req.query.from) filter.scheduledAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.scheduledAt.$lte = new Date(req.query.to);
    }
    const posts = await ScheduledPost.find(filter).sort({ scheduledAt: 1 }).lean();
    res.status(200).json({ success: true, timezone: SCHEDULER_TIMEZONE, count: posts.length, data: posts });
  } catch (error) {
    next(error);
  }
}

export async function getSchedulerOverview(req, res, next) {
  try {
    const filter = { userId: req.user._id };
    if (req.query.from || req.query.to) {
      filter.scheduledAt = {};
      if (req.query.from) filter.scheduledAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.scheduledAt.$lte = new Date(req.query.to);
    }
    const [posts, recommendations] = await Promise.all([
      ScheduledPost.find(filter).sort({ scheduledAt: 1 }).lean(),
      getPeakHours({ userId: req.user._id, platform: req.query.platform || "all" }),
    ]);
    res.status(200).json({ success: true, timezone: SCHEDULER_TIMEZONE, posts, recommendations });
  } catch (error) {
    next(error);
  }
}

export async function getSchedulerRecommendations(req, res, next) {
  try {
    const recommendations = await getPeakHours({ userId: req.user._id, platform: req.query.platform || "all" });
    res.status(200).json({ success: true, data: recommendations });
  } catch (error) {
    next(error);
  }
}

export async function getSchedulerCampaign(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      const error = new Error("Invalid campaign id.");
      error.statusCode = 400;
      throw error;
    }

    const campaign = await Campaign.findOne({ _id: req.params.id, userId: req.user._id }).lean();
    if (!campaign) {
      const error = new Error("Campaign was not found for this user.");
      error.statusCode = 404;
      throw error;
    }

    const contentIds = [...new Set([
      campaign.contentId,
      ...(campaign.contentIds || []),
      campaign.generatedContentId,
      ...(campaign.generatedContentIds || []),
    ].filter(Boolean).map(String))];
    const contents = contentIds.length
      ? await Content.find({
        _id: { $in: contentIds },
        $or: [{ userId: req.user._id }, { userId: null }],
      }).sort({ createdAt: 1 }).lean()
      : [];
    const posts = contents.length
      ? contents.map((content) => toSchedulingPost(content, campaign))
      : [toSchedulingPost(null, campaign)].filter((post) => (
        post.caption || post.callToAction || post.hashtags.length || post.imageUrl
      ));

    res.status(200).json({
      success: true,
      data: {
        campaign: {
          _id: campaign._id,
          name: campaign.name,
          productName: campaign.productName,
          caption: campaign.caption,
          hashtags: campaign.hashtags || [],
          callToAction: campaign.callToAction,
          generatedImageUrl: campaign.generatedImageUrl,
          generatedImages: campaign.generatedImages || [],
        },
        posts,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createScheduledPost(req, res, next) {
  try {
    const references = await resolveReferences({ ...req.body, userId: req.user._id });
    const suppliedHashtags = Array.isArray(req.body.hashtags) && req.body.hashtags.length > 0
      ? req.body.hashtags
      : references.content?.hashtags || references.campaign?.hashtags || [];
    const text = buildPostText({
      ...req.body,
      caption: req.body.caption || references.content?.caption || references.campaign?.caption,
      hashtags: suppliedHashtags,
      callToAction: req.body.callToAction || references.content?.callToAction || references.campaign?.callToAction,
      content: references.content,
    });
    if (!text) {
      const error = new Error("Post text is required. Generate content or provide a caption before scheduling.");
      error.statusCode = 400;
      throw error;
    }
    const recommendations = req.body.autoSchedule
      ? await getPeakHours({ userId: req.user._id, platform: references.platform })
      : null;
    const dayIndex = req.body.autoSchedule ? Number(req.body.dayIndex) : null;
    const recommended = recommendations?.platforms?.[references.platform]?.days?.[dayIndex]?.bestTime;
    const scheduledAt = req.body.autoSchedule
      ? dateAtPakistanHour(req.body.calendarDate, recommended?.startHour)
      : parseFutureDate(req.body.scheduledAt);
    await ensureNoConflict({ userId: req.user._id, socialAccountId: references.account?._id, scheduledAt });

    const status = references.account ? "scheduled" : "draft";
    const post = await ScheduledPost.create({
      userId: req.user._id,
      socialAccountId: references.account?._id || null,
      contentId: references.content?._id || null,
      campaignId: references.campaign?._id || null,
      platform: references.platform,
      title: String(req.body.title || references.campaign?.name || "Scheduled post").trim(),
      text,
      mediaUrl: String(req.body.mediaUrl || campaignImageForPlatform(references.campaign, references.platform) || references.content?.productImage || "").trim(),
      scheduledAt,
      status,
      timezone: SCHEDULER_TIMEZONE,
      nextAttemptAt: status === "scheduled" ? scheduledAt : null,
    });

    res.status(201).json({
      success: true,
      message: status === "draft" ? "Saved as a draft. Connect a social account before publishing." : "Post scheduled successfully.",
      data: post,
    });
  } catch (error) {
    next(error);
  }
}

export async function reschedulePost(req, res, next) {
  try {
    const post = await ScheduledPost.findOne({ _id: req.params.id, userId: req.user._id });
    if (!post) {
      const error = new Error("Scheduled post not found.");
      error.statusCode = 404;
      throw error;
    }
    if (!EDITABLE_STATUSES.includes(post.status)) {
      const error = new Error("This post cannot be rescheduled in its current status.");
      error.statusCode = 409;
      throw error;
    }
    const scheduledAt = parseFutureDate(req.body.scheduledAt);
    await ensureNoConflict({ userId: req.user._id, socialAccountId: post.socialAccountId, scheduledAt, excludeId: post._id });
    post.scheduledAt = scheduledAt;
    post.nextAttemptAt = post.socialAccountId ? scheduledAt : null;
    post.status = post.socialAccountId ? "scheduled" : "draft";
    post.errorMessage = "";
    await post.save();
    res.status(200).json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
}

export async function cancelScheduledPost(req, res, next) {
  try {
    const post = await ScheduledPost.findOne({ _id: req.params.id, userId: req.user._id });
    if (!post) {
      const error = new Error("Scheduled post not found.");
      error.statusCode = 404;
      throw error;
    }
    if (!["draft", "scheduled", "failed"].includes(post.status)) {
      const error = new Error("Only draft, scheduled, or failed posts can be cancelled.");
      error.statusCode = 409;
      throw error;
    }
    post.status = "cancelled";
    post.nextAttemptAt = null;
    await post.save();
    res.status(200).json({ success: true, data: post });
  } catch (error) {
    next(error);
  }
}

export async function deleteScheduledPost(req, res, next) {
  try {
    const post = await ScheduledPost.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
      status: { $in: ["draft", "scheduled", "failed", "cancelled"] },
    });
    if (!post) {
      const error = new Error("Only draft, scheduled, failed, or cancelled posts can be deleted.");
      error.statusCode = 404;
      throw error;
    }
    res.status(200).json({ success: true, message: "Scheduled post deleted." });
  } catch (error) {
    next(error);
  }
}

export async function runSchedulerTick(req, res, next, scheduler = processDueScheduledPosts) {
  try {
    await scheduler();
    res.status(200).json({ success: true, message: "Scheduled post processing completed." });
  } catch (error) {
    next(error);
  }
}

export function testSchedulerAuth(req, res) {
  res.status(200).json({
    success: true,
    message: "Cron authentication successful.",
  });
}

import mongoose from "mongoose";

const scheduledPostSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    socialAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SocialAccount",
      default: null,
      index: true,
    },
    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Content",
      default: null,
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Campaign",
      default: null,
      index: true,
    },
    platform: {
      type: String,
      required: true,
      enum: ["instagram", "facebook", "linkedin", "twitter"],
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      default: "Scheduled post",
      trim: true,
      maxlength: 160,
    },
    mediaUrl: {
      type: String,
      default: "",
    },
    scheduledAt: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["draft", "scheduled", "publishing", "published", "failed", "cancelled"],
      default: "scheduled",
      index: true,
    },
    platformPostId: {
      type: String,
      default: "",
    },
    errorMessage: {
      type: String,
      default: "",
    },
    retryCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    maxRetries: {
      type: Number,
      min: 0,
      default: 3,
    },
    nextAttemptAt: {
      type: Date,
      default: null,
      index: true,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    timezone: {
      type: String,
      default: "Asia/Karachi",
      trim: true,
    },
    engagement: {
      likes: { type: Number, min: 0, default: 0 },
      comments: { type: Number, min: 0, default: 0 },
      shares: { type: Number, min: 0, default: 0 },
      reach: { type: Number, min: 0, default: 0 },
      impressions: { type: Number, min: 0, default: 0 },
      hasData: { type: Boolean, default: false },
      capturedAt: { type: Date, default: null },
    },
    publishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export default mongoose.model("ScheduledPost", scheduledPostSchema);

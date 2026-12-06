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
      required: true,
      index: true,
    },
    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Content",
      default: null,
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
      enum: ["draft", "scheduled", "publishing", "published", "failed"],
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

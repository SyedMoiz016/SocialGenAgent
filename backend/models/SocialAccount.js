import mongoose from "mongoose";

const socialAccountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    platform: {
      type: String,
      required: true,
      enum: ["instagram", "facebook", "linkedin", "twitter"],
      lowercase: true,
      trim: true,
    },
    platformUserId: {
      type: String,
      required: true,
      trim: true,
    },
    username: {
      type: String,
      trim: true,
      default: "",
    },
    displayName: {
      type: String,
      trim: true,
      default: "",
    },
    profileImage: {
      type: String,
      default: "",
    },
    accessToken: {
      type: String,
      required: true,
      select: false,
    },
    refreshToken: {
      type: String,
      select: false,
      default: "",
    },
    tokenExpiresAt: {
      type: Date,
      default: null,
    },
    scopes: {
      type: [String],
      default: [],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
      select: false,
    },
    connected: {
      type: Boolean,
      default: true,
    },
    connectedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

socialAccountSchema.index(
  { userId: 1, platform: 1, platformUserId: 1 },
  { unique: true }
);

socialAccountSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    _id: this._id,
    platform: this.platform,
    platformUserId: this.platformUserId,
    username: this.username,
    displayName: this.displayName,
    profileImage: this.profileImage,
    scopes: this.scopes,
    connected: this.connected,
    connectedAt: this.connectedAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("SocialAccount", socialAccountSchema);

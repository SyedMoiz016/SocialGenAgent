import mongoose from "mongoose";

const securityOtpChallengeSchema = new mongoose.Schema(
  {
    challengeId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ["login", "change_password", "enable_2fa", "disable_2fa"],
      required: true,
      index: true,
    },
    otpHash: {
      type: String,
      required: true,
      select: false,
    },
    newPasswordHash: {
      type: String,
      select: false,
    },
    otpExpiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    otpAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    otpTotalAttempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    otpLastSentAt: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "used", "expired"],
      default: "pending",
      index: true,
    },
    requestIpHash: {
      type: String,
      default: "",
      select: false,
    },
  },
  { timestamps: true }
);

securityOtpChallengeSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });
securityOtpChallengeSchema.index(
  { userId: 1, purpose: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } }
);

export default mongoose.model("SecurityOtpChallenge", securityOtpChallengeSchema);

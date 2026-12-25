import mongoose from "mongoose";

const pendingRegistrationSchema = new mongoose.Schema(
  {
    verificationId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    organization: {
      type: String,
      trim: true,
      default: "SocialGen AI Workspace",
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    otpHash: {
      type: String,
      required: true,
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
    otpSentCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    status: {
      type: String,
      enum: ["pending", "verified", "expired"],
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

pendingRegistrationSchema.index(
  { email: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } }
);

pendingRegistrationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export default mongoose.model("PendingRegistration", pendingRegistrationSchema);

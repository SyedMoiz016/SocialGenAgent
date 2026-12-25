import mongoose from "mongoose";

const otpRateLimitSchema = new mongoose.Schema(
  {
    scope: { type: String, required: true },
    key: { type: String, required: true },
    count: { type: Number, required: true, default: 0 },
    windowStartedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

otpRateLimitSchema.index({ scope: 1, key: 1 }, { unique: true });
otpRateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("OtpRateLimit", otpRateLimitSchema);

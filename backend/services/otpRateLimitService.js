import OtpRateLimit from "../models/OtpRateLimit.js";

export async function consumeOtpRateLimit({ scope, key, limit, windowMs }) {
  const now = new Date();
  const windowStartedAt = new Date(now.getTime() - windowMs);
  const expiresAt = new Date(now.getTime() + windowMs);
  const existing = await OtpRateLimit.findOne({ scope, key });

  if (existing && existing.windowStartedAt > windowStartedAt) {
    if (existing.count >= limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.windowStartedAt.getTime() + windowMs - now.getTime()) / 1000)),
      };
    }

    const updated = await OtpRateLimit.findOneAndUpdate(
      { _id: existing._id, count: { $lt: limit } },
      { $inc: { count: 1 } },
      { new: true }
    );

    if (updated) return { allowed: true, retryAfterSeconds: 0 };
    return consumeOtpRateLimit({ scope, key, limit, windowMs });
  }

  if (existing) {
    await OtpRateLimit.updateOne(
      { _id: existing._id },
      { $set: { count: 1, windowStartedAt: now, expiresAt } }
    );
    return { allowed: true, retryAfterSeconds: 0 };
  }

  try {
    await OtpRateLimit.create({ scope, key, count: 1, windowStartedAt: now, expiresAt });
    return { allowed: true, retryAfterSeconds: 0 };
  } catch (error) {
    if (error?.code === 11000) {
      return consumeOtpRateLimit({ scope, key, limit, windowMs });
    }
    throw error;
  }
}

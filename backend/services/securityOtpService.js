import SecurityOtpChallenge from "../models/SecurityOtpChallenge.js";
import User from "../models/User.js";
import { sendSecurityOtpEmail } from "./emailService.js";
import { consumeOtpRateLimit } from "./otpRateLimitService.js";
import { hashPassword } from "../utils/passwordHash.js";
import {
  assertOtpSecret,
  createVerificationId,
  generateOtp,
  getOtpConfig,
  hashOtp,
  hashRateLimitKey,
  safeHashMatch,
} from "../utils/otpSecurity.js";

const SECURITY_PURPOSES = new Set(["login", "change_password", "enable_2fa", "disable_2fa"]);
const RATE_WINDOW_MS = 60 * 60 * 1000;

function validationError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getClientIp(req) {
  return req?.ip || req?.headers?.["x-forwarded-for"]?.split(",")[0]?.trim() || "unknown";
}

export function maskEmail(email) {
  const [localPart, domain] = String(email).split("@");
  const visible = localPart.length <= 2 ? localPart.slice(0, 1) : localPart.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(2, localPart.length - visible.length))}@${domain}`;
}

async function enforceSecurityRateLimits({ userId, purpose, ip }) {
  const userLimit = await consumeOtpRateLimit({
    scope: `security-otp-${purpose}-user`,
    key: hashRateLimitKey(`security-otp-${purpose}-user`, userId),
    limit: 10,
    windowMs: RATE_WINDOW_MS,
  });
  const ipLimit = await consumeOtpRateLimit({
    scope: `security-otp-${purpose}-ip`,
    key: hashRateLimitKey(`security-otp-${purpose}-ip`, ip),
    limit: 30,
    windowMs: RATE_WINDOW_MS,
  });

  if (!userLimit.allowed || !ipLimit.allowed) {
    const error = validationError("Too many verification requests. Please try again later.", 429);
    error.retryAfterSeconds = Math.max(userLimit.retryAfterSeconds, ipLimit.retryAfterSeconds);
    throw error;
  }
}

function assertPurpose(purpose) {
  if (!SECURITY_PURPOSES.has(purpose)) throw validationError("Invalid security verification purpose.");
}

async function expireExistingChallenge(userId, purpose) {
  const existing = await SecurityOtpChallenge.findOne({ userId, purpose, status: "pending" }).select("otpLastSentAt otpExpiresAt");
  if (!existing) return;

  if (existing.otpExpiresAt <= new Date()) {
    await SecurityOtpChallenge.updateOne({ _id: existing._id, status: "pending" }, { $set: { status: "expired" } });
    return;
  }

  const config = getOtpConfig();
  const retryAfterSeconds = Math.ceil((existing.otpLastSentAt.getTime() + config.resendSeconds * 1000 - Date.now()) / 1000);
  if (retryAfterSeconds > 0) {
    const error = validationError(`Please wait ${retryAfterSeconds} seconds before requesting another code.`, 429);
    error.retryAfterSeconds = retryAfterSeconds;
    throw error;
  }

  await SecurityOtpChallenge.updateOne({ _id: existing._id, status: "pending" }, { $set: { status: "expired" } });
}

export async function createSecurityOtpChallenge({ user, purpose, newPassword, req }) {
  assertOtpSecret();
  assertPurpose(purpose);
  const config = getOtpConfig();
  const ip = getClientIp(req);

  await expireExistingChallenge(user._id, purpose);
  await enforceSecurityRateLimits({ userId: user._id, purpose, ip });

  const challengeId = createVerificationId();
  const otp = generateOtp();
  const now = new Date();
  const challenge = {
    challengeId,
    userId: user._id,
    purpose,
    otpHash: hashOtp({ otp, email: user.email, verificationId: challengeId, purpose }),
    otpExpiresAt: new Date(now.getTime() + config.expiryMinutes * 60 * 1000),
    otpLastSentAt: now,
    requestIpHash: hashRateLimitKey("security-ip", ip),
  };

  if (typeof newPassword === "string") challenge.newPasswordHash = await hashPassword(newPassword);

  let created;
  try {
    created = await SecurityOtpChallenge.create(challenge);
    await sendSecurityOtpEmail({ recipient: user.email, firstName: user.fullName.split(/\s+/)[0], otp });
  } catch (error) {
    if (created?._id) await SecurityOtpChallenge.deleteOne({ _id: created._id });
    if (error?.code === 11000) {
      throw validationError("A verification code is already active. Please use the code sent to your email.", 429);
    }
    throw error;
  }

  return {
    challengeId: created.challengeId,
    email: maskEmail(user.email),
    expiresAt: created.otpExpiresAt.toISOString(),
    resendAvailableAt: new Date(now.getTime() + config.resendSeconds * 1000).toISOString(),
  };
}

export async function resendSecurityOtpChallenge({ challengeId, req, expectedUserId }) {
  assertOtpSecret();
  const query = { challengeId, status: "pending" };
  if (expectedUserId) query.userId = expectedUserId;
  const challenge = await SecurityOtpChallenge.findOne(query).select("userId purpose otpHash otpExpiresAt otpLastSentAt otpTotalAttempts");
  if (!challenge) throw validationError("This verification request is invalid or has expired.", 400);

  const config = getOtpConfig();
  if (challenge.otpTotalAttempts >= config.maxAttempts) {
    await SecurityOtpChallenge.updateOne({ _id: challenge._id, status: "pending" }, { $set: { status: "expired" } });
    throw validationError("Maximum verification attempts reached. Request a new code.", 429);
  }
  if (challenge.otpExpiresAt <= new Date()) {
    await SecurityOtpChallenge.updateOne({ _id: challenge._id, status: "pending" }, { $set: { status: "expired" } });
    throw validationError("This verification request is invalid or has expired.", 400);
  }

  const retryAfterSeconds = Math.ceil((challenge.otpLastSentAt.getTime() + config.resendSeconds * 1000 - Date.now()) / 1000);
  if (retryAfterSeconds > 0) {
    const error = validationError(`Please wait ${retryAfterSeconds} seconds before requesting another code.`, 429);
    error.retryAfterSeconds = retryAfterSeconds;
    throw error;
  }

  const user = await User.findById(challenge.userId);
  if (!user) throw validationError("This verification request is invalid or has expired.", 400);
  await enforceSecurityRateLimits({ userId: user._id, purpose: challenge.purpose, ip: getClientIp(req) });

  const otp = generateOtp();
  const now = new Date();
  const updated = await SecurityOtpChallenge.findOneAndUpdate(
    { _id: challenge._id, status: "pending", otpLastSentAt: challenge.otpLastSentAt },
    {
      $set: {
        otpHash: hashOtp({ otp, email: user.email, verificationId: challenge.challengeId, purpose: challenge.purpose }),
        otpExpiresAt: new Date(now.getTime() + config.expiryMinutes * 60 * 1000),
        otpLastSentAt: now,
        otpAttempts: 0,
      },
    },
    { new: true }
  );
  if (!updated) throw validationError("Verification request changed. Please try again.", 409);

  try {
    await sendSecurityOtpEmail({ recipient: user.email, firstName: user.fullName.split(/\s+/)[0], otp });
  } catch (error) {
    throw error;
  }

  return {
    email: maskEmail(user.email),
    expiresAt: updated.otpExpiresAt.toISOString(),
    resendAvailableAt: new Date(now.getTime() + config.resendSeconds * 1000).toISOString(),
  };
}

export async function getSecurityOtpChallengeStatus(challengeId) {
  const challenge = await SecurityOtpChallenge.findOne({ challengeId, status: "pending" }).select("userId otpExpiresAt otpLastSentAt");
  if (!challenge || challenge.otpExpiresAt <= new Date()) {
    if (challenge) await SecurityOtpChallenge.updateOne({ _id: challenge._id, status: "pending" }, { $set: { status: "expired" } });
    throw validationError("This verification request is invalid or has expired.", 400);
  }

  const user = await User.findById(challenge.userId).select("email");
  if (!user) throw validationError("This verification request is invalid or has expired.", 400);
  const config = getOtpConfig();
  return {
    email: maskEmail(user.email),
    expiresAt: challenge.otpExpiresAt.toISOString(),
    resendAvailableAt: new Date(challenge.otpLastSentAt.getTime() + config.resendSeconds * 1000).toISOString(),
  };
}

export async function consumeSecurityOtpChallenge({ challengeId, otp, expectedUserId }) {
  assertOtpSecret();
  if (!/^[0-9]{6}$/.test(String(otp || ""))) throw validationError("Enter the six-digit verification code.");

  const query = { challengeId, status: "pending" };
  if (expectedUserId) query.userId = expectedUserId;
  const challenge = await SecurityOtpChallenge.findOne(query).select("+otpHash +newPasswordHash userId purpose otpExpiresAt otpAttempts otpTotalAttempts");
  if (!challenge || challenge.otpExpiresAt <= new Date()) {
    if (challenge) await SecurityOtpChallenge.updateOne({ _id: challenge._id, status: "pending" }, { $set: { status: "expired" } });
    throw validationError("This verification code is invalid or has expired.", 400);
  }

  const config = getOtpConfig();
  if (challenge.otpAttempts >= config.maxAttempts || challenge.otpTotalAttempts >= config.maxAttempts) {
    await SecurityOtpChallenge.updateOne({ _id: challenge._id, status: "pending" }, { $set: { status: "expired" } });
    throw validationError("Maximum verification attempts reached. Request a new code.", 429);
  }

  const user = await User.findById(challenge.userId);
  if (!user) throw validationError("This verification request is invalid or has expired.", 400);
  const suppliedHash = hashOtp({ otp, email: user.email, verificationId: challenge.challengeId, purpose: challenge.purpose });
  if (!safeHashMatch(challenge.otpHash, suppliedHash)) {
    const updated = await SecurityOtpChallenge.findOneAndUpdate(
      { _id: challenge._id, status: "pending", otpAttempts: { $lt: config.maxAttempts }, otpTotalAttempts: { $lt: config.maxAttempts } },
      { $inc: { otpAttempts: 1, otpTotalAttempts: 1 } },
      { new: true }
    );
    if (updated?.otpAttempts >= config.maxAttempts || updated?.otpTotalAttempts >= config.maxAttempts) {
      await SecurityOtpChallenge.updateOne({ _id: updated._id, status: "pending" }, { $set: { status: "expired" } });
      throw validationError("Maximum verification attempts reached. Request a new code.", 429);
    }
    throw validationError("Invalid verification code.", 400);
  }

  const claimed = await SecurityOtpChallenge.findOneAndUpdate(
    {
      _id: challenge._id,
      status: "pending",
      otpHash: challenge.otpHash,
      otpExpiresAt: { $gt: new Date() },
      otpAttempts: { $lt: config.maxAttempts },
      otpTotalAttempts: { $lt: config.maxAttempts },
    },
    { $set: { status: "used" }, $unset: { otpHash: "" } },
    { new: true }
  ).select("+newPasswordHash userId purpose newPasswordHash");

  if (!claimed) throw validationError("This verification code is invalid or has already been used.", 400);
  return { challenge: claimed, user };
}

export async function clearChallengePassword(challengeId) {
  await SecurityOtpChallenge.updateOne({ challengeId }, { $unset: { newPasswordHash: "" } });
}

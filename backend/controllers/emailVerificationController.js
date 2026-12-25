import PendingRegistration from "../models/PendingRegistration.js";
import User from "../models/User.js";
import { validateEmailDomain } from "../services/emailDomainService.js";
import { sendVerificationOtpEmail } from "../services/emailService.js";
import { consumeOtpRateLimit } from "../services/otpRateLimitService.js";
import { hashPassword, verifyPassword } from "../utils/passwordHash.js";
import {
  assertOtpSecret,
  createVerificationId,
  generateOtp,
  getOtpConfig,
  hashOtp,
  hashRateLimitKey,
  safeHashMatch,
} from "../utils/otpSecurity.js";
import { validatePasswordPair } from "../utils/passwordPolicy.js";
import { isValidEmail, normalizeEmail } from "../utils/emailValidation.js";

const RATE_WINDOW_MS = 60 * 60 * 1000;

function getClientIp(req) {
  return req.ip || req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || "unknown";
}

function maskEmail(email) {
  const [localPart, domain] = email.split("@");
  const visible = localPart.length <= 2 ? localPart.slice(0, 1) : localPart.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(2, localPart.length - visible.length))}@${domain}`;
}

function validationError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function enforceRegistrationRateLimits(email, ip) {
  const config = getOtpConfig();
  const emailLimit = await consumeOtpRateLimit({
    scope: "registration-email",
    key: hashRateLimitKey("registration-email", email),
    limit: 5,
    windowMs: RATE_WINDOW_MS,
  });
  const ipLimit = await consumeOtpRateLimit({
    scope: "registration-ip",
    key: hashRateLimitKey("registration-ip", ip),
    limit: 20,
    windowMs: RATE_WINDOW_MS,
  });

  if (!emailLimit.allowed || !ipLimit.allowed) {
    const retryAfterSeconds = Math.max(emailLimit.retryAfterSeconds, ipLimit.retryAfterSeconds, config.resendSeconds);
    const error = validationError("Too many verification requests. Please try again later.", 429);
    error.retryAfterSeconds = retryAfterSeconds;
    throw error;
  }
}

async function markExpiredIfNeeded(pending) {
  if (pending?.otpExpiresAt && pending.otpExpiresAt <= new Date()) {
    await PendingRegistration.updateOne({ _id: pending._id, status: "pending" }, { $set: { status: "expired" } });
    return true;
  }
  return false;
}

export async function register(req, res, next) {
  try {
    const { fullName, organization, password, confirmPassword } = req.body;
    const email = normalizeEmail(req.body.email);

    if (!fullName || !email || !password || !confirmPassword) {
      throw validationError("Full name, email, password, and confirmation are required.");
    }
    if (!isValidEmail(email)) throw validationError("Please enter a valid email address.");

    const passwordResult = validatePasswordPair(password, confirmPassword, [fullName, email]);
    if (!passwordResult.valid) throw validationError(passwordResult.errors.join(" "));
    assertOtpSecret();

    const ip = getClientIp(req);
    await enforceRegistrationRateLimits(email, ip);

    const existingUser = await User.findOne({ emailNormalized: email }).select("isEmailVerified");
    if (existingUser) {
      throw validationError("An account with this email address already exists. Please log in or reset your password.", 409);
    }

    const expiredPending = await PendingRegistration.findOne({ email, status: "pending", otpExpiresAt: { $lte: new Date() } });
    if (expiredPending) await PendingRegistration.deleteOne({ _id: expiredPending._id });

    const existingPending = await PendingRegistration.findOne({ email, status: "pending" }).select("verificationId +passwordHash");
    if (existingPending) {
      const canResume = await verifyPassword(password, existingPending.passwordHash);
      if (!canResume) {
        throw validationError("Email verification is already in progress. Use the verification code sent to your email.", 409);
      }
      return res.status(409).json({
        success: false,
        message: "Email verification is already in progress. Request a new code instead.",
        verificationId: existingPending.verificationId,
        email: maskEmail(email),
      });
    }

    const domainResult = await validateEmailDomain(email);
    if (domainResult.status === "invalid") {
      throw validationError("This email domain cannot receive emails. Please check your email address.");
    }
    if (domainResult.status === "temporary") {
      throw validationError("Email verification is temporarily unavailable. Please try again later.", 503);
    }

    const verificationId = createVerificationId();
    const otp = generateOtp();
    const config = getOtpConfig();
    const now = new Date();
    const otpExpiresAt = new Date(now.getTime() + config.expiryMinutes * 60 * 1000);
    const passwordHash = await hashPassword(password);

    let pending;
    try {
      pending = await PendingRegistration.create({
        verificationId,
        fullName: String(fullName).trim(),
        email,
        organization: organization ? String(organization).trim() : undefined,
        passwordHash,
        otpHash: hashOtp({ otp, email, verificationId }),
        otpExpiresAt,
        otpLastSentAt: now,
        requestIpHash: hashRateLimitKey("ip", ip),
      });
    } catch (error) {
      if (error?.code === 11000) throw validationError("Email verification is already in progress. Request a new code instead.", 409);
      throw error;
    }

    try {
      await sendVerificationOtpEmail({ recipient: email, firstName: String(fullName).trim().split(/\s+/)[0], otp });
    } catch (error) {
      await PendingRegistration.deleteOne({ _id: pending._id });
      throw error;
    }

    res.status(201).json({
      success: true,
      message: "Verification email request accepted. Please check your inbox for the code to activate your account.",
      verificationId,
      email: maskEmail(email),
      expiresAt: otpExpiresAt.toISOString(),
      resendAvailableAt: new Date(now.getTime() + config.resendSeconds * 1000).toISOString(),
    });
  } catch (error) {
    next(error);
  }
}

export async function getVerificationStatus(req, res, next) {
  try {
    const pending = await PendingRegistration.findOne({ verificationId: req.params.verificationId, status: "pending" }).select("email otpExpiresAt otpLastSentAt");
    if (!pending || await markExpiredIfNeeded(pending)) {
      throw validationError("This verification request is invalid or has expired.", 404);
    }

    const config = getOtpConfig();
    res.status(200).json({
      success: true,
      email: maskEmail(pending.email),
      expiresAt: pending.otpExpiresAt.toISOString(),
      resendAvailableAt: new Date(pending.otpLastSentAt.getTime() + config.resendSeconds * 1000).toISOString(),
    });
  } catch (error) {
    next(error);
  }
}

export async function resendOtp(req, res, next) {
  try {
    assertOtpSecret();
    const verificationId = String(req.body.verificationId || "");
    const pending = await PendingRegistration.findOne({ verificationId, status: "pending" }).select("email fullName otpLastSentAt otpTotalAttempts");
    if (!pending || await markExpiredIfNeeded(pending)) {
      throw validationError("This verification request is invalid or has expired.", 400);
    }

    const config = getOtpConfig();
    if (pending.otpTotalAttempts >= config.maxAttempts) {
      await PendingRegistration.updateOne({ _id: pending._id, status: "pending" }, { $set: { status: "expired" } });
      throw validationError("Maximum verification attempts reached. Please create a new registration.", 429);
    }
    const retryAfterSeconds = Math.ceil((pending.otpLastSentAt.getTime() + config.resendSeconds * 1000 - Date.now()) / 1000);
    if (retryAfterSeconds > 0) {
      const error = validationError(`Please wait ${retryAfterSeconds} seconds before requesting another code.`, 429);
      error.retryAfterSeconds = retryAfterSeconds;
      throw error;
    }

    const ip = getClientIp(req);
    await enforceRegistrationRateLimits(pending.email, ip);

    const otp = generateOtp();
    const now = new Date();
    const updated = await PendingRegistration.findOneAndUpdate(
      { _id: pending._id, status: "pending", otpLastSentAt: pending.otpLastSentAt },
      {
        $set: {
          otpHash: hashOtp({ otp, email: pending.email, verificationId }),
          otpExpiresAt: new Date(now.getTime() + config.expiryMinutes * 60 * 1000),
          otpLastSentAt: now,
          otpAttempts: 0,
        },
        $inc: { otpSentCount: 1 },
      },
      { new: true }
    );
    if (!updated) throw validationError("Verification request changed. Please try again.", 409);

    try {
      await sendVerificationOtpEmail({ recipient: pending.email, firstName: pending.fullName.split(/\s+/)[0], otp });
    } catch (error) {
      throw error;
    }

    res.status(200).json({
      success: true,
      message: "Verification email request accepted. Please check your inbox for the new code.",
      expiresAt: updated.otpExpiresAt.toISOString(),
      resendAvailableAt: new Date(now.getTime() + config.resendSeconds * 1000).toISOString(),
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    assertOtpSecret();
    const verificationId = String(req.body.verificationId || "");
    const otp = String(req.body.otp || "");
    if (!/^[0-9]{6}$/.test(otp)) throw validationError("Enter the six-digit verification code.");

    const pending = await PendingRegistration.findOne({ verificationId, status: "pending" }).select("+passwordHash +otpHash");
    if (!pending || await markExpiredIfNeeded(pending)) {
      throw validationError("This verification code is invalid or has expired.", 400);
    }

    const config = getOtpConfig();
    if (pending.otpAttempts >= config.maxAttempts || pending.otpTotalAttempts >= config.maxAttempts) {
      throw validationError("Maximum verification attempts reached. Request a new code.", 429);
    }

    const suppliedHash = hashOtp({ otp, email: pending.email, verificationId });
    if (!safeHashMatch(pending.otpHash, suppliedHash)) {
      const updated = await PendingRegistration.findOneAndUpdate(
        { _id: pending._id, status: "pending", otpAttempts: { $lt: config.maxAttempts }, otpTotalAttempts: { $lt: config.maxAttempts } },
        { $inc: { otpAttempts: 1, otpTotalAttempts: 1 } },
        { new: true }
      );
      if (updated?.otpAttempts >= config.maxAttempts || updated?.otpTotalAttempts >= config.maxAttempts) {
        throw validationError("Maximum verification attempts reached. Request a new code.", 429);
      }
      throw validationError("Invalid verification code.", 400);
    }

    const claimed = await PendingRegistration.findOneAndUpdate(
      {
        _id: pending._id,
        status: "pending",
        otpHash: pending.otpHash,
        otpExpiresAt: { $gt: new Date() },
        otpAttempts: { $lt: config.maxAttempts },
        otpTotalAttempts: { $lt: config.maxAttempts },
      },
      {
        $set: { status: "verified" },
        $unset: { otpHash: "", otpExpiresAt: "", otpLastSentAt: "", otpAttempts: "", otpTotalAttempts: "" },
      },
      { new: true }
    ).select("+passwordHash");
    if (!claimed) throw validationError("This verification code is invalid or has already been used.", 400);

    try {
      await User.create({
        fullName: claimed.fullName,
        email: claimed.email,
        organization: claimed.organization,
        password: claimed.passwordHash,
        isEmailVerified: true,
        emailVerifiedAt: new Date(),
      });
    } catch (error) {
      if (error?.code === 11000) throw validationError("An account with this email address already exists. Please log in or reset your password.", 409);
      throw error;
    }

    await PendingRegistration.deleteOne({ _id: claimed._id });
    res.status(200).json({ success: true, message: "Email verified successfully." });
  } catch (error) {
    next(error);
  }
}

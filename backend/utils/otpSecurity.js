import crypto from "node:crypto";

function positiveInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function getOtpConfig() {
  return {
    secret: process.env.OTP_SECRET || "",
    expiryMinutes: positiveInteger(process.env.OTP_EXPIRY_MINUTES, 5),
    resendSeconds: positiveInteger(process.env.OTP_RESEND_SECONDS, 60),
    maxAttempts: positiveInteger(process.env.OTP_MAX_ATTEMPTS, 5),
  };
}

export function assertOtpSecret() {
  if (getOtpConfig().secret.length < 32) {
    const error = new Error("OTP_SECRET must be configured with at least 32 characters.");
    error.statusCode = 500;
    throw error;
  }
}

export function generateOtp() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export function createVerificationId() {
  return crypto.randomBytes(24).toString("hex");
}

export function hashOtp({ otp, email, verificationId, purpose = "registration" }) {
  assertOtpSecret();
  return crypto
    .createHmac("sha256", getOtpConfig().secret)
    .update(`${purpose}:${verificationId}:${String(email).toLowerCase().trim()}:${otp}`)
    .digest("hex");
}

export function safeHashMatch(expectedHash, actualHash) {
  const expected = Buffer.from(String(expectedHash || ""), "hex");
  const actual = Buffer.from(String(actualHash || ""), "hex");
  return expected.length === actual.length && expected.length > 0 && crypto.timingSafeEqual(expected, actual);
}

export function hashRateLimitKey(scope, value) {
  return crypto.createHash("sha256").update(`${scope}:${String(value || "")}`).digest("hex");
}

import assert from "node:assert/strict";
import test from "node:test";
import { generateOtp, hashOtp, safeHashMatch } from "../utils/otpSecurity.js";

process.env.OTP_SECRET = "otp-test-secret-that-is-at-least-32-characters";

test("generates six-digit OTPs and protects them with a bound HMAC", () => {
  const otp = generateOtp();
  assert.match(otp, /^[0-9]{6}$/);

  const hash = hashOtp({ otp, email: "User@example.com", verificationId: "verification-1" });
  const same = hashOtp({ otp, email: "user@example.com", verificationId: "verification-1" });
  const differentEmail = hashOtp({ otp, email: "other@example.com", verificationId: "verification-1" });
  const differentPurpose = hashOtp({ otp, email: "user@example.com", verificationId: "verification-1", purpose: "login" });

  assert.equal(safeHashMatch(hash, same), true);
  assert.equal(safeHashMatch(hash, differentEmail), false);
  assert.equal(safeHashMatch(hash, differentPurpose), false);
  assert.equal(safeHashMatch(hash, hashOtp({ otp: "000000", email: "user@example.com", verificationId: "verification-1" })), false);
});

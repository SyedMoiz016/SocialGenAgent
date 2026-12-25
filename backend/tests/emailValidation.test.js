import assert from "node:assert/strict";
import test from "node:test";
import { toEmailDeliveryError } from "../services/emailDeliveryErrors.js";
import { buildVerificationEmail } from "../services/emailService.js";
import { isValidEmail, normalizeEmail } from "../utils/emailValidation.js";

test("normalizes and validates registration email addresses", () => {
  assert.equal(normalizeEmail("  User@Example.COM  "), "user@example.com");
  assert.equal(isValidEmail("user@example.com"), true);
  assert.equal(isValidEmail("user@company"), false);
  assert.equal(isValidEmail("@example.com"), false);
  assert.equal(isValidEmail("not-an-email"), false);
});

test("maps explicit recipient rejection separately from temporary mail failures", () => {
  const rejected = toEmailDeliveryError({ code: "EENVELOPE", rejected: ["user@example.com"] });
  const temporary = toEmailDeliveryError({ code: "ETIMEDOUT" });

  assert.equal(rejected.statusCode, 400);
  assert.match(rejected.message, /couldn't send a verification code/i);
  assert.equal(temporary.statusCode, 503);
  assert.match(temporary.message, /temporarily unavailable/i);
});

test("builds a concise verification message without promotional links or tracking content", () => {
  const message = buildVerificationEmail({ firstName: "Ava", otp: "012345", expiryMinutes: 5 });

  assert.equal(message.subject, "Your SocialGen AI verification code");
  assert.match(message.text, /012345/);
  assert.match(message.html, /Verify your email address/);
  assert.doesNotMatch(message.html, /tracking|unsubscribe|https?:\/\//i);
  assert.doesNotMatch(message.html, /<img\b/i);
});

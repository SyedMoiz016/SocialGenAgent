import assert from "node:assert/strict";
import test from "node:test";
import { toEmailDeliveryError } from "../services/emailDeliveryErrors.js";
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

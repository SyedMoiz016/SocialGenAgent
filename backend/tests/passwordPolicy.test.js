import assert from "node:assert/strict";
import test from "node:test";
import { validatePasswordPair } from "../utils/passwordPolicy.js";

test("accepts a password that meets the policy", () => {
  const result = validatePasswordPair("SecurePass!9", "SecurePass!9", ["user@example.com"]);
  assert.equal(result.valid, true);
});

test("rejects passwords that are too short, missing uppercase, or missing an allowed special character", () => {
  const result = validatePasswordPair("lowercase!", "lowercase!");
  assert.equal(result.valid, false);
  assert.match(result.errors.join(" "), /at least 8/i);
  assert.match(result.errors.join(" "), /uppercase/i);
});

test("rejects common passwords even when they include the required characters", () => {
  const result = validatePasswordPair("Password123!", "Password123!");
  assert.equal(result.valid, false);
  assert.match(result.errors.join(" "), /less common/i);
});

test("rejects mismatched confirmation and passwords longer than 128 characters", () => {
  const mismatch = validatePasswordPair("SecurePass!9", "SecurePass!8");
  const tooLong = validatePasswordPair(`${"SecurePass!9".repeat(12)}x`, `${"SecurePass!9".repeat(12)}x`);
  assert.equal(mismatch.valid, false);
  assert.match(mismatch.errors.join(" "), /do not match/i);
  assert.equal(tooLong.valid, false);
  assert.match(tooLong.errors.join(" "), /no more than 128/i);
});

import assert from "node:assert/strict";
import test from "node:test";
import { ARGON2ID_OPTIONS, hashPassword, needsArgon2Migration, verifyPassword } from "../utils/passwordHash.js";

test("creates salted Argon2id hashes with the required parameters", async () => {
  const first = await hashPassword("SecurePass!9");
  const second = await hashPassword("SecurePass!9");

  assert.match(first, /^\$argon2id\$/);
  assert.match(first, /m=19456,t=2,p=1/);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("SecurePass!9", first), true);
  assert.equal(await verifyPassword("wrong-password", first), false);
  assert.deepEqual(ARGON2ID_OPTIONS, {
    algorithm: ARGON2ID_OPTIONS.algorithm,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
    outputLen: 32,
  });
});

test("recognizes bcrypt hashes for one-time login migration", () => {
  assert.equal(needsArgon2Migration("$2b$12$abcdefghijklmnopqrstuuuuuuuuuuuuuuuuuuuuuuuuuuuuuu"), true);
  assert.equal(needsArgon2Migration("$argon2id$v=19$m=19456,t=2,p=1$hash$hash"), false);
});

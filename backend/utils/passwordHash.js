import { Algorithm, hash as argonHash, verify as argonVerify } from "@node-rs/argon2";
import bcrypt from "bcryptjs";

export const ARGON2ID_OPTIONS = Object.freeze({
  algorithm: Algorithm.Argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
});

export function isArgon2Hash(value) {
  return typeof value === "string" && /^\$argon2(?:id|i|d)\$/.test(value);
}

export function isBcryptHash(value) {
  return typeof value === "string" && /^\$2[aby]\$\d{2}\$/.test(value);
}

export async function hashPassword(password) {
  return argonHash(String(password), ARGON2ID_OPTIONS);
}

export async function verifyPassword(password, storedHash) {
  if (isArgon2Hash(storedHash)) {
    return argonVerify(storedHash, String(password));
  }

  if (isBcryptHash(storedHash)) {
    return bcrypt.compare(String(password), storedHash);
  }

  // Unsupported values are never interpreted as plaintext passwords.
  return false;
}

export function needsArgon2Migration(storedHash) {
  return isBcryptHash(storedHash);
}

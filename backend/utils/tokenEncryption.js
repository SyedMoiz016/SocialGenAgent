import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getEncryptionKey() {
  if (!process.env.TOKEN_ENCRYPTION_KEY) {
    const error = new Error("TOKEN_ENCRYPTION_KEY is not configured.");
    error.statusCode = 500;
    throw error;
  }

  return crypto.createHash("sha256").update(process.env.TOKEN_ENCRYPTION_KEY).digest();
}

export function encryptToken(value) {
  if (!value) return "";

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(value), "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [iv.toString("base64"), authTag.toString("base64"), encrypted.toString("base64")].join(".");
}

export function decryptToken(value) {
  if (!value) return "";

  const [iv, authTag, encrypted] = String(value).split(".");
  if (!iv || !authTag || !encrypted) {
    const error = new Error("Stored OAuth token is invalid.");
    error.statusCode = 500;
    throw error;
  }

  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getEncryptionKey(),
    Buffer.from(iv, "base64")
  );

  decipher.setAuthTag(Buffer.from(authTag, "base64"));

  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function hashValue(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

import validator from "validator";

export function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

export function isValidEmail(value) {
  return validator.isEmail(normalizeEmail(value), {
    allow_utf8_local_part: false,
    require_tld: true,
  });
}

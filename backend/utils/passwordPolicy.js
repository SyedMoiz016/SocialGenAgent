import zxcvbn from "zxcvbn";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_SPECIAL_CHARACTERS = "_!?@$";

function hasAllowedSpecialCharacter(password) {
  return [...PASSWORD_SPECIAL_CHARACTERS].some((character) => password.includes(character));
}

export function assessPassword(password, userInputs = []) {
  const value = String(password || "");
  const strength = zxcvbn(value, userInputs.filter(Boolean).map(String));
  const checks = {
    minLength: value.length >= PASSWORD_MIN_LENGTH,
    maxLength: value.length <= PASSWORD_MAX_LENGTH,
    uppercase: /[A-Z]/.test(value),
    special: hasAllowedSpecialCharacter(value),
    strength: strength.score >= 2,
  };

  const errors = [];
  if (!checks.minLength) errors.push(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`);
  if (!checks.maxLength) errors.push(`Password must be no more than ${PASSWORD_MAX_LENGTH} characters.`);
  if (!checks.uppercase) errors.push("Password must include at least one uppercase letter.");
  if (!checks.special) errors.push(`Password must include one of: ${PASSWORD_SPECIAL_CHARACTERS.split("").join(" ")}.`);
  if (!checks.strength) errors.push("Choose a less common password with more than one type of character.");

  return {
    valid: errors.length === 0,
    checks,
    errors,
    score: strength.score,
    label: ["Weak", "Weak", "Medium", "Strong", "Very Strong"][strength.score] || "Weak",
    feedback: strength.feedback,
  };
}

export function validatePasswordPair(password, confirmPassword, userInputs = []) {
  const result = assessPassword(password, userInputs);
  const matches = String(password || "") === String(confirmPassword || "");
  return {
    ...result,
    checks: { ...result.checks, matches },
    valid: result.valid && matches,
    errors: matches ? result.errors : [...result.errors, "Passwords do not match."],
  };
}

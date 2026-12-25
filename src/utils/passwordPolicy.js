import zxcvbn from "zxcvbn";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_SPECIAL_CHARACTERS = "_!?@$";

export function assessPassword(password, confirmPassword = "", userInputs = []) {
  const value = String(password || "");
  const result = zxcvbn(value, userInputs.filter(Boolean).map(String));
  const checks = {
    minLength: value.length >= PASSWORD_MIN_LENGTH,
    maxLength: value.length <= PASSWORD_MAX_LENGTH,
    uppercase: /[A-Z]/.test(value),
    special: [...PASSWORD_SPECIAL_CHARACTERS].some((character) => value.includes(character)),
    matches: value.length > 0 && value === String(confirmPassword || ""),
    strength: result.score >= 2,
  };

  return {
    checks,
    valid: Object.values(checks).every(Boolean),
    score: result.score,
    label: ["Weak", "Weak", "Medium", "Strong", "Very Strong"][result.score] || "Weak",
    errors: [
      !checks.minLength && `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
      !checks.maxLength && `Password must be no more than ${PASSWORD_MAX_LENGTH} characters.`,
      !checks.uppercase && "Password must include at least one uppercase letter.",
      !checks.special && `Password must include one of: ${PASSWORD_SPECIAL_CHARACTERS.split("").join(" ")}.`,
      !checks.strength && "Choose a less common password with more than one type of character.",
      !checks.matches && "Passwords do not match.",
    ].filter(Boolean),
  };
}

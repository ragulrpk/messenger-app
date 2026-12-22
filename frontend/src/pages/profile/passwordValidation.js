export const passwordPolicy =
  "Use at least 8 characters, including an uppercase letter, a number and a symbol. Dots and spaces are not allowed.";

export function newPasswordError(value) {
  if (!value.trim()) return "Enter a password.";
  if (new TextEncoder().encode(value).length > 72)
    return "Password must be 72 UTF-8 bytes or fewer.";
  if (value.length < 8) return "Use at least 8 characters.";
  if (/[.\s]/u.test(value)) return "Passwords cannot contain dots or spaces.";
  if (
    !/\p{Lu}/u.test(value) ||
    !/[0-9]/.test(value) ||
    !/[\p{P}\p{S}]/u.test(value)
  )
    return "Include at least one uppercase letter, one number and one symbol.";
  return "";
}

// Mirror the backend policy and count BCrypt's UTF-8 byte limit.
export function validatePasswordChange(values) {
  const errors = {};
  for (const field of ["currentPassword"]) {
    const value = values[field];
    if (!value.trim()) errors[field] = "Enter a password.";
    else if (new TextEncoder().encode(value).length > 72)
      errors[field] = "Password must be 72 UTF-8 bytes or fewer.";
  }
  const replacementError = newPasswordError(values.newPassword);
  if (replacementError) errors.newPassword = replacementError;
  if (!errors.newPassword && values.newPassword === values.currentPassword)
    errors.newPassword = "Choose a different new password.";
  if (!values.confirmPassword || values.newPassword !== values.confirmPassword)
    errors.confirmPassword = "Passwords do not match.";
  return errors;
}

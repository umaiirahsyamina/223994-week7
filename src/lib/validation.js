// Client-side checks are for a better user experience only.
// The real enforcement happens in functions/index.js and firestore.rules.

export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 500;
export const PASSWORD_MIN = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = email => EMAIL_PATTERN.test(email.trim());

/** Returns an error message, or "" when the task input is valid. */
export function validateTask(title, description = "") {
  const t = title.trim();
  if (!t) return "Please enter a task title.";
  if (t.length > TITLE_MAX) return `Title must be at most ${TITLE_MAX} characters.`;
  if (description.trim().length > DESCRIPTION_MAX) {
    return `Description must be at most ${DESCRIPTION_MAX} characters.`;
  }
  return "";
}

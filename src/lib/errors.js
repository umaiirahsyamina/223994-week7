// Map Firebase error codes to friendly messages. Raw error text is never shown.

const AUTH_MESSAGES = {
  "auth/invalid-credential": "Incorrect email or password.",
  "auth/wrong-password": "Incorrect email or password.",
  "auth/user-not-found": "Incorrect email or password.",
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/missing-email": "Please enter your email address.",
  "auth/missing-password": "Please enter your password.",
  "auth/email-already-in-use": "An account with this email already exists. Try logging in instead.",
  "auth/weak-password": "That password is too weak. Use at least 8 characters.",
  "auth/password-does-not-meet-requirements": "That password does not meet the password requirements.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
  "auth/network-request-failed": "Network error. Check your internet connection and try again.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/operation-not-allowed": "Email/password sign-in is not enabled for this app.",
};

export const authErrorMessage = error =>
  AUTH_MESSAGES[error?.code] ?? "Something went wrong. Please try again.";

// Messages for these codes are written by our own Cloud Functions
// (functions/index.js), so they are safe and helpful to show as-is.
const SERVER_MESSAGE_CODES = new Set([
  "functions/invalid-argument",
  "functions/resource-exhausted",
]);

const FUNCTION_MESSAGES = {
  "functions/unauthenticated": "Your session has expired. Please log in again.",
  "functions/not-found": "That task no longer exists.",
  "functions/permission-denied": "You are not allowed to do that. (Admins only.)",
  "functions/unavailable": "Network problem. Please try again.",
  "functions/deadline-exceeded": "The request timed out. Please try again.",
};

export function functionErrorMessage(error) {
  if (SERVER_MESSAGE_CODES.has(error?.code) && error.message) return error.message;
  return FUNCTION_MESSAGES[error?.code] ?? "Something went wrong. Please try again.";
}

const FIRESTORE_MESSAGES = {
  "permission-denied": "You do not have permission to view these tasks.",
  "failed-precondition": "The task index is still being built. Please try again in a few minutes.",
  unavailable: "You appear to be offline. Tasks will update when you reconnect.",
};

export const firestoreErrorMessage = error =>
  FIRESTORE_MESSAGES[error?.code] ?? "Unable to load tasks. Please refresh the page.";

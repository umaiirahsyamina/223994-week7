/**
 * Student Task Web App – callable Cloud Functions (2nd gen).
 *
 * Every task WRITE goes through one of these functions. The browser can only
 * READ its own tasks (see firestore.rules); it can never write to Firestore.
 *
 * Each function follows the same order:
 *   1. Authentication     – reject callers without a valid Firebase ID token.
 *   2. Authorisation      – admin-only functions also require the custom claim
 *                           admin === true in the verified token.
 *   3. Rate limit         – per user, per minute, separately for writes and reads.
 *   4. Input validation   – strict allow-list of fields, types, lengths and values.
 *   5. Ownership check    – inside a transaction, the task's uid must equal the
 *                           caller's uid (otherwise "not-found").
 *   6. Write / read       – the server sets uid and timestamps itself.
 * Unexpected errors are logged and replaced with a generic message.
 */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

initializeApp();
const db = getFirestore();

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const REGION = "asia-southeast1"; // must match getFunctions(app, REGION) in src/firebase.js

const TITLE_MAX = 100;
const DESCRIPTION_MAX = 500;
const PRIORITIES = ["Low", "Medium", "High"]; // allow-list
const DEFAULT_PRIORITY = "Medium";
const MAX_TASKS_PER_USER = 200;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMITS = {
  write: 30, // create / toggle / edit / delete calls per user per minute
  read: 30, // summary / admin-stats calls per user per minute
};
const TASK_ID_PATTERN = /^[A-Za-z0-9]{1,128}$/;
// Control characters are rejected (newlines and tabs are allowed in descriptions only).
/* eslint-disable no-control-regex -- matching control characters is the point here */
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const CONTROL_CHARS_EXCEPT_NEWLINE_TAB = /[\u0000-\u0008\u000B-\u001F\u007F]/;
/* eslint-enable no-control-regex */

const CALLABLE_OPTIONS = {
  region: REGION,
  maxInstances: 10,
  // App Check is OFF by default. To turn it on:
  //   1. Register the web app with App Check (reCAPTCHA Enterprise) in the
  //      Firebase Console and initialise App Check in src/firebase.js
  //      (initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(KEY) })).
  //   2. Change the line below to `enforceAppCheck: true` and redeploy.
  // Calls without a valid App Check token are then rejected before our code runs.
  enforceAppCheck: false,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Returns the caller's uid or throws "unauthenticated". The uid ONLY ever comes from the verified token. */
function requireAuth(request) {
  if (!request.auth || typeof request.auth.uid !== "string") {
    throw new HttpsError("unauthenticated", "Please log in first.");
  }
  return request.auth.uid;
}

/**
 * Admin status comes ONLY from the custom claim inside the verified ID token
 * (set by scripts/setAdmin.js with the Admin SDK). Nothing the client sends,
 * and no Firestore document, can make someone an admin.
 */
function requireAdmin(request) {
  if (request.auth?.token?.admin !== true) {
    throw new HttpsError("permission-denied", "Admins only.");
  }
}

/**
 * Ensures `data` is a plain object containing only allowed fields and every required one.
 * Any extra field (for example "uid", "createdAt", "completed" on create) is rejected.
 */
function checkFields(data, required, optional = []) {
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new HttpsError("invalid-argument", "Request data must be an object.");
  }
  const allowed = new Set([...required, ...optional]);
  for (const key of Object.keys(data)) {
    if (!allowed.has(key)) {
      throw new HttpsError("invalid-argument", `Unknown field: ${key.slice(0, 40)}`);
    }
  }
  for (const key of required) {
    if (!(key in data)) {
      throw new HttpsError("invalid-argument", `Missing field: ${key}`);
    }
  }
}

/** For functions that take no input: allow no data or an empty object only. */
function checkNoFields(data) {
  if (data === null || data === undefined) return;
  checkFields(data, []);
}

function validateTitle(value) {
  if (typeof value !== "string") {
    throw new HttpsError("invalid-argument", "Title must be text.");
  }
  const title = value.trim();
  if (title.length < 1 || title.length > TITLE_MAX) {
    throw new HttpsError("invalid-argument", `Title must contain 1-${TITLE_MAX} characters.`);
  }
  if (CONTROL_CHARS.test(title)) {
    throw new HttpsError("invalid-argument", "Title contains invalid characters.");
  }
  return title;
}

function validateDescription(value) {
  if (value === undefined) return "";
  if (typeof value !== "string") {
    throw new HttpsError("invalid-argument", "Description must be text.");
  }
  const description = value.trim();
  if (description.length > DESCRIPTION_MAX) {
    throw new HttpsError("invalid-argument", `Description must be at most ${DESCRIPTION_MAX} characters.`);
  }
  if (CONTROL_CHARS_EXCEPT_NEWLINE_TAB.test(description)) {
    throw new HttpsError("invalid-argument", "Description contains invalid characters.");
  }
  return description;
}

/** Allow-list: exactly "Low", "Medium" or "High" (case-sensitive). Anything else is rejected. */
function validatePriority(value) {
  if (typeof value !== "string" || !PRIORITIES.includes(value)) {
    throw new HttpsError("invalid-argument", `Priority must be one of: ${PRIORITIES.join(", ")}.`);
  }
  return value;
}

function validateTaskId(value) {
  if (typeof value !== "string" || !TASK_ID_PATTERN.test(value)) {
    throw new HttpsError("invalid-argument", "Invalid task ID.");
  }
  return value;
}

function validateCompleted(value) {
  if (typeof value !== "boolean") {
    throw new HttpsError("invalid-argument", "Completed must be true or false.");
  }
  return value;
}

/**
 * Fixed-window rate limit stored in rateLimits/{uid} (unreadable by clients),
 * with a separate counter per bucket ("write" / "read").
 * Runs in a transaction so concurrent calls cannot both slip past the limit.
 */
async function enforceRateLimit(uid, bucket) {
  const max = RATE_LIMITS[bucket];
  const ref = db.collection("rateLimits").doc(uid);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const now = Date.now();
    const entry = snap.exists ? snap.get(bucket) : undefined;

    if (!entry || typeof entry.windowStart !== "number" || now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
      tx.set(ref, { [bucket]: { windowStart: now, count: 1 } }, { merge: true });
      return;
    }
    if (entry.count >= max) {
      throw new HttpsError("resource-exhausted", "Too many requests. Please wait a minute and try again.");
    }
    tx.set(ref, { [bucket]: { windowStart: entry.windowStart, count: entry.count + 1 } }, { merge: true });
  });
}

/**
 * Reads a task inside a transaction and checks the caller owns it.
 * A missing task and someone else's task give the SAME error, so an attacker
 * cannot learn whether another user's task ID exists.
 */
async function getOwnedTask(tx, taskId, uid) {
  const ref = db.collection("tasks").doc(taskId);
  const snap = await tx.get(ref);
  if (!snap.exists || snap.get("uid") !== uid) {
    throw new HttpsError("not-found", "Task not found.");
  }
  return { ref, snap };
}

/**
 * Counts tasks with Firestore count() aggregation queries (no documents are
 * downloaded, so no titles or descriptions are ever read).
 * `base` is either the whole collection or a query already filtered by uid.
 *
 * Tasks created before the priority feature have no `priority` field; the app
 * treats them as "Medium", so Medium = total - Low - High.
 */
async function countTasks(base) {
  const count = async q => (await q.count().get()).data().count;
  const [total, completed, low, high] = await Promise.all([
    count(base),
    count(base.where("completed", "==", true)),
    count(base.where("priority", "==", "Low")),
    count(base.where("priority", "==", "High")),
  ]);
  return {
    total,
    completed,
    pending: total - completed,
    byPriority: { Low: low, Medium: total - low - high, High: high },
  };
}

/**
 * Wraps a handler with the shared options and error handling.
 * HttpsErrors (our own, safe messages) pass through; anything else is logged
 * server-side and the client only sees a generic "internal" error.
 */
function secureCallable(name, { bucket, adminOnly = false }, handler) {
  return onCall(CALLABLE_OPTIONS, async request => {
    try {
      const uid = requireAuth(request);
      if (adminOnly) requireAdmin(request);
      await enforceRateLimit(uid, bucket);
      return await handler(request.data, uid);
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      logger.error(`${name} failed`, {
        uid: request.auth?.uid ?? null,
        message: error?.message,
        stack: error?.stack,
      });
      throw new HttpsError("internal", "Something went wrong.");
    }
  });
}

// ---------------------------------------------------------------------------
// Task write functions
// ---------------------------------------------------------------------------

// CREATE TASK — data: { title, description?, priority? }   (priority defaults to "Medium")
exports.createTask = secureCallable("createTask", { bucket: "write" }, async (data, uid) => {
  checkFields(data, ["title"], ["description", "priority"]);
  const title = validateTitle(data.title);
  const description = validateDescription(data.description);
  const priority = data.priority === undefined ? DEFAULT_PRIORITY : validatePriority(data.priority);

  const tasks = db.collection("tasks");
  const ref = tasks.doc(); // auto-generated alphanumeric ID

  await db.runTransaction(async tx => {
    const countSnap = await tx.get(tasks.where("uid", "==", uid).count());
    if (countSnap.data().count >= MAX_TASKS_PER_USER) {
      throw new HttpsError(
        "resource-exhausted",
        `You can have at most ${MAX_TASKS_PER_USER} tasks. Delete some before adding more.`
      );
    }
    tx.create(ref, {
      uid, // from the verified token, never from request.data
      title,
      description,
      priority,
      completed: false,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return { id: ref.id };
});

// TOGGLE TASK — data: { taskId, completed? }
// If `completed` is sent the task is set to that value (idempotent); otherwise it is flipped.
exports.toggleTask = secureCallable("toggleTask", { bucket: "write" }, async (data, uid) => {
  checkFields(data, ["taskId"], ["completed"]);
  const taskId = validateTaskId(data.taskId);
  const requested = data.completed === undefined ? undefined : validateCompleted(data.completed);

  const completed = await db.runTransaction(async tx => {
    const { ref, snap } = await getOwnedTask(tx, taskId, uid);
    const next = requested ?? !snap.get("completed");
    tx.update(ref, { completed: next, updatedAt: FieldValue.serverTimestamp() });
    return next;
  });

  return { completed };
});

// EDIT TASK — data: { taskId, title, description?, priority? }
// Omitted optional fields keep their current values.
exports.editTask = secureCallable("editTask", { bucket: "write" }, async (data, uid) => {
  checkFields(data, ["taskId", "title"], ["description", "priority"]);
  const taskId = validateTaskId(data.taskId);
  const changes = { title: validateTitle(data.title), updatedAt: FieldValue.serverTimestamp() };
  if (data.description !== undefined) changes.description = validateDescription(data.description);
  if (data.priority !== undefined) changes.priority = validatePriority(data.priority);

  await db.runTransaction(async tx => {
    const { ref } = await getOwnedTask(tx, taskId, uid);
    tx.update(ref, changes);
  });

  return { ok: true };
});

// DELETE TASK — data: { taskId }
exports.deleteTask = secureCallable("deleteTask", { bucket: "write" }, async (data, uid) => {
  checkFields(data, ["taskId"]);
  const taskId = validateTaskId(data.taskId);

  await db.runTransaction(async tx => {
    const { ref } = await getOwnedTask(tx, taskId, uid);
    tx.delete(ref);
  });

  return { ok: true };
});

// ---------------------------------------------------------------------------
// Read-only summary functions
// ---------------------------------------------------------------------------

// GET TASK SUMMARY — data: none
// Counts ONLY the caller's tasks: every query is filtered by request.auth.uid.
// Returns { total, completed, pending, byPriority: { Low, Medium, High } }.
exports.getTaskSummary = secureCallable("getTaskSummary", { bucket: "read" }, async (data, uid) => {
  checkNoFields(data);
  return countTasks(db.collection("tasks").where("uid", "==", uid));
});

// GET ADMIN STATS — data: none — admins only (custom claim admin: true).
// Returns numbers only: no titles, descriptions, emails or uids of other students.
exports.getAdminStats = secureCallable("getAdminStats", { bucket: "read", adminOnly: true }, async data => {
  checkNoFields(data);

  const [tasks, totalUsers] = await Promise.all([
    countTasks(db.collection("tasks")),
    countAuthUsers(),
  ]);

  return {
    totalUsers,
    totalTasks: tasks.total,
    completed: tasks.completed,
    pending: tasks.pending,
    byPriority: tasks.byPriority,
    averageTasksPerUser: totalUsers ? Math.round((tasks.total / totalUsers) * 10) / 10 : 0,
  };
});

/** Number of registered accounts (pages through Firebase Auth, 1000 at a time). */
async function countAuthUsers() {
  let total = 0;
  let pageToken;
  do {
    const page = await getAuth().listUsers(1000, pageToken);
    total += page.users.length;
    pageToken = page.pageToken;
  } while (pageToken);
  return total;
}

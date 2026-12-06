#!/usr/bin/env node
/**
 * ONE-TIME LOCAL SCRIPT: grant (or remove) the admin custom claim for one account.
 *
 * This runs ONLY on your own machine with your own Google credentials. It is
 * not deployed, and there is deliberately NO Cloud Function that can grant admin,
 * so nobody can make themselves an admin from the browser.
 *
 * Usage (from the project root, after `cd functions && npm install`):
 *   node scripts/setAdmin.js someone@student.upm.edu.my            # grant admin
 *   node scripts/setAdmin.js someone@student.upm.edu.my --remove   # remove admin
 *
 * Credentials (Application Default Credentials). Use ONE of:
 *   a) Google Cloud CLI (recommended, no key file):
 *        gcloud auth application-default login
 *        gcloud auth application-default set-quota-project <project-id>
 *   b) A service-account key stored OUTSIDE this project folder (never commit it):
 *        set GOOGLE_APPLICATION_CREDENTIALS=C:\keys\my-key.json      (Windows cmd)
 *        $env:GOOGLE_APPLICATION_CREDENTIALS="C:\keys\my-key.json"   (PowerShell)
 *
 * The project ID is read from .firebaserc (or the GCLOUD_PROJECT env variable).
 * After running, the user must log out and log in again (or wait up to an hour)
 * for the new claim to appear in their ID token.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

// Reuse firebase-admin from functions/node_modules instead of adding it to the web app.
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

function projectId() {
  if (process.env.GCLOUD_PROJECT) return process.env.GCLOUD_PROJECT;
  const rc = JSON.parse(readFileSync(new URL("../.firebaserc", import.meta.url), "utf8"));
  return rc.projects?.default;
}

const [email, flag] = process.argv.slice(2);
const remove = flag === "--remove";

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (flag && !remove)) {
  console.error("Usage: node scripts/setAdmin.js <email> [--remove]");
  process.exit(1);
}

const project = projectId();
if (!project) {
  console.error("Could not find the project ID in .firebaserc. Set GCLOUD_PROJECT and try again.");
  process.exit(1);
}

initializeApp({ credential: applicationDefault(), projectId: project });

try {
  const auth = getAuth();
  const user = await auth.getUserByEmail(email);
  // Keep any other custom claims the user already has.
  const claims = { ...(user.customClaims ?? {}) };
  if (remove) delete claims.admin;
  else claims.admin = true;

  await auth.setCustomUserClaims(user.uid, claims);
  console.log(`${remove ? "Removed" : "Granted"} admin for ${email} (uid ${user.uid}) in project ${project}.`);
  console.log("They must log out and log in again for the change to take effect.");
} catch (error) {
  if (error.code === "auth/user-not-found") {
    console.error(`No account with email ${email} exists in project ${project}.`);
  } else {
    console.error("Failed:", error.message);
    console.error("Check your credentials (see the comment at the top of this script).");
  }
  process.exit(1);
}

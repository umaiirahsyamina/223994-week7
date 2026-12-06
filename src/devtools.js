// DEVELOPMENT ONLY — loaded from main.jsx when running `npm run dev`, and
// removed from production builds.
//
// Exposes the Firebase SDK on window.__fb so the attacks in SECURITY_TESTS.md
// can be run from the browser console. This does not weaken security: an
// attacker can always load the Firebase SDK and the public config themselves.
// The protection comes from firestore.rules and the Cloud Functions.
import * as fs from "firebase/firestore";
import * as fn from "firebase/functions";
import * as authSdk from "firebase/auth";
import { auth, db, functions } from "./firebase";

window.__fb = { auth, db, functions, fs, fn, authSdk };
console.info("[dev] Firebase SDK available as window.__fb (see SECURITY_TESTS.md)");

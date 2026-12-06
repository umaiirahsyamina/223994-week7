
# Student Task Web App

**SSE3308 Web Application Development: Assignment**

**Live app:** <https://student-task-system-lab-d8d1f.web.app>

A secure, serverless task manager for students, built with **React (Vite)** and
**Firebase** (Authentication, Cloud Firestore and Cloud Functions).

Each student registers with an email and password, then manages a private list of
tasks. Tasks update in real time, and no student can read or change another
student's tasks, even by calling Firebase directly from the browser console.

---

## Features

| Area | What it does |
|------|--------------|
| **Authentication** | Separate Login and Register views. Register has a *confirm password* field. Client-side checks (valid email, password of at least 8 characters, passwords match). Firebase error codes are mapped to friendly messages. A loading screen shows while the session is checked. |
| **Dashboard** | "Hi, *name or email*" greeting, progress ring, and three summary cards (**Total**, **Completed**, **Pending**) computed from the live task list. Empty state when there are no tasks. |
| **Real-time tasks** | Only the signed-in student's tasks, newest first, through a Firestore `onSnapshot` listener. |
| **Task operations** | Add (title required, description optional, priority), mark complete or incomplete with a checkbox, edit the title, description and priority inline, delete with a confirmation dialog. Buttons show loading and disabled states while a call runs. Success and error toasts. |
| **Priority** *(extension)* | Every task is **Low**, **Medium** (default) or **High**. Each task shows a coloured badge (High red, Medium amber, Low grey). The Tasks page can filter by priority and sort by *newest*, *oldest* or *priority*. |
| **Task summary** *(extension)* | The Profile page shows totals and a per-priority breakdown from the `getTaskSummary` Cloud Function, with a **Refresh summary** button. |
| **Admin role** *(extension)* | Accounts with the `admin: true` custom claim see an **Admin** page with system-wide statistics (numbers only) from the admin-only `getAdminStats` function. |
| **Tasks page** | Filter by status and priority, search by title or description, and sort. |
| **Profile page** | Email, UID, role, account dates, the server summary, and a short explanation of how the data is protected. |
| **Responsive UI** | Sidebar on desktop and tablet; top bar with bottom navigation on mobile. Light and dark mode follow the system setting. |

---

## Architecture: how Authentication, Firestore and Cloud Functions work together

```
 Browser (React)                                      Firebase
 ───────────────                                      ────────
 Login / Register ──── email + password ───────────►  Authentication
        ◄──────────── signed ID token (uid, ─────────  (custom claim admin: true is
                      optional admin claim)             set only by scripts/setAdmin.js)
                                                         │ token is attached to
 Dashboard                                               │ every request below
   READ  onSnapshot(tasks where uid == me,               ▼
         orderBy createdAt desc) ──────────────────►  Cloud Firestore
                                                       └ Security Rules: allow read only if
                                                         resource.data.uid == request.auth.uid
                                                       └ all browser writes denied

   WRITE httpsCallable("createTask" | "toggleTask" ──► Cloud Functions (asia-southeast1)
         | "editTask" | "deleteTask")                  1. verify token (request.auth)
                                                       2. per-user rate limit
   READ  httpsCallable("getTaskSummary"                3. validate input (allow-list)
         | "getAdminStats")                            4. ownership check in a transaction
                                                          (admin claim check for getAdminStats)
                                                       5. write / count with the Admin SDK ──► Firestore
        ◄──────────── onSnapshot pushes changes ─────────────────────────────────────────────┘
```

1. **Authentication** signs the student in and gives the browser an ID token
   containing their `uid`, plus `admin: true` for admins. The Firebase SDK sends
   this token automatically with every Firestore request and every callable
   function call. Firebase verifies its signature, so it cannot be forged or edited.
2. **Firestore (reads)**: the dashboard subscribes to
   `tasks where uid == currentUser.uid orderBy createdAt desc`. The Security
   Rules let a document be read only when its `uid` equals the caller's `uid`.
3. **Cloud Functions (writes and summaries)**: the rules forbid every write from
   the browser. All changes go through four callable functions that check the
   token, validate the input, verify ownership and then write with the Admin SDK.
   Two read-only functions return counts calculated on the server.
4. **Real-time loop**: when a function writes to Firestore, the dashboard's
   `onSnapshot` listener receives the change and the UI updates immediately.

### Data model: collection `tasks`

| Field | Type | Set by |
|-------|------|--------|
| `uid` | string | Server, from `request.auth.uid` |
| `title` | string, 1–100 characters, trimmed | Client input, validated by the server |
| `description` | string, 0–500 characters | Client input, validated by the server |
| `priority` | `"Low"`, `"Medium"` or `"High"` (default `"Medium"`) | Client input, validated against an allow-list by the server |
| `completed` | boolean | Server (`false` on create; changed by `toggleTask`) |
| `createdAt` | timestamp | Server (`FieldValue.serverTimestamp()`) |
| `updatedAt` | timestamp | Server (`FieldValue.serverTimestamp()`) |

Tasks created before the priority feature have no `priority` field. The app and
the summary functions treat them as **Medium**.

The `rateLimits/{uid}` collection stores per-user call counters (`write` and
`read`). Only the server can access it.

### Cloud Functions (`functions/index.js`)

| Function | Who can call it | Request data | Returns |
|----------|-----------------|--------------|---------|
| `createTask` | Any signed-in user | `{ title, description?, priority? }` | `{ id }` |
| `toggleTask` | The task's owner | `{ taskId, completed? }`: sets `completed` if sent, otherwise flips it | `{ completed }` |
| `editTask` | The task's owner | `{ taskId, title, description?, priority? }` (omitted fields keep their values) | `{ ok: true }` |
| `deleteTask` | The task's owner | `{ taskId }` | `{ ok: true }` |
| `getTaskSummary` | Any signed-in user (own tasks only) | none | `{ total, completed, pending, byPriority: { Low, Medium, High } }` |
| `getAdminStats` | Admins only (`admin: true` claim) | none | `{ totalUsers, totalTasks, completed, pending, byPriority, averageTasksPerUser }` |

`updateTask` from the previous version was renamed to `editTask`.

---

## Folder structure

```
223994-week7/
├── firebase.json              Firebase project config (Firestore + Functions)
├── firestore.rules            Firestore Security Rules (default deny)
├── firestore.indexes.json     Composite indexes on tasks: (uid, createdAt), (uid, completed), (uid, priority)
├── functions/
│   ├── index.js               Callable functions (tasks, summary, admin stats)
│   └── package.json
├── scripts/
│   └── setAdmin.js            ONE-TIME local script to grant/remove the admin claim (never deployed)
├── src/
│   ├── firebase.js            Firebase initialisation (Auth, Firestore, Functions in asia-southeast1)
│   ├── main.jsx               React entry point
│   ├── App.jsx                Auth state listener → Login or Dashboard
│   ├── devtools.js            Dev-only console helper for SECURITY_TESTS.md (not in production builds)
│   ├── index.css              All styles (design tokens in :root)
│   ├── lib/
│   │   ├── tasksApi.js        Wrappers around the callable functions (the only write path)
│   │   ├── validation.js      Client-side checks and priority constants (UX only)
│   │   └── errors.js          Firebase error code → friendly message
│   ├── pages/
│   │   ├── Login.jsx          Login / Register views
│   │   └── Dashboard.jsx      App shell, live task listener, task actions, admin-claim check, dialogs, toasts
│   ├── views/
│   │   ├── Overview.jsx       Greeting, progress, summary cards, recent tasks
│   │   ├── TasksView.jsx      Full task list: status/priority filters, search, sort
│   │   ├── Profile.jsx        Account details, server task summary, security explanation
│   │   └── AdminView.jsx      Admin-only statistics page
│   └── components/
│       ├── AddTaskForm.jsx    Title + priority + optional description
│       ├── TaskList.jsx       Task rows: checkbox, priority badge, inline edit, delete
│       ├── Priority.jsx       Priority dropdown and badge
│       ├── ConfirmDialog.jsx  Accessible confirmation dialog
│       └── Icons.jsx          Inline SVG icons
├── README.md
└── SECURITY_TESTS.md          Attack tests to demonstrate the security
```

---

## Setup

**Prerequisites:** Node.js 20 or newer (the functions target Node 24 on Firebase),
the Firebase CLI (`npm install -g firebase-tools`), and a Firebase project on the
**Blaze** plan (required for Cloud Functions).

```bash
# 1. Install dependencies (root and functions)
npm install
cd functions && npm install && cd ..

# 2. Log in to Firebase and select the project
firebase login
firebase use student-task-system-lab-d8d1f
```

3. In the Firebase Console, enable **Authentication → Sign-in method → Email/Password**.

## Run locally

```bash
npm run dev
```

Open the URL that Vite prints (usually <http://localhost:5173>). The local front
end talks to the **deployed** Firestore and Cloud Functions, so deploy them first.

## Deploy

```bash
firebase deploy --only functions,firestore:rules,firestore:indexes
```

- Because `updateTask` was renamed to `editTask`, the CLI asks whether to delete
  the old `updateTask` function. Answer **Yes**.
- The composite indexes can take a few minutes to build. Check progress in
  **Firestore → Indexes**.
- **Front end (Firebase Hosting):** build, then deploy the `dist/` folder:
  ```bash
  npm run build
  firebase deploy --only hosting
  ```
  The site is served at <https://student-task-system-lab-d8d1f.web.app>. The
  hosting settings in `firebase.json` send every route to `index.html` and add
  basic security headers. The dev-only console helper (`window.__fb`) is not
  included in this production build.

## Making an account an admin (optional)

There is **no** Cloud Function or button that grants admin. You set the
`admin: true` custom claim yourself, from your own computer, with
`scripts/setAdmin.js`.

1. Register the account in the app first.
2. Give the script Google credentials (Application Default Credentials). Choose **one** option:
   - **Google Cloud CLI** (no key file). Install the [gcloud CLI](https://cloud.google.com/sdk/docs/install), then:
     ```bash
     gcloud auth application-default login
     gcloud auth application-default set-quota-project student-task-system-lab-d8d1f
     ```
   - **Service-account key.** Go to Firebase Console → Project settings → Service
     accounts → **Generate new private key**. Save the file **outside this project
     folder** (for example `C:\keys\task-app-admin.json`) and never commit it. Then:
     ```powershell
     $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\keys\task-app-admin.json"   # PowerShell
     ```
3. Run:
   ```bash
   node scripts/setAdmin.js admin@student.upm.edu.my            # grant
   node scripts/setAdmin.js admin@student.upm.edu.my --remove   # remove
   ```
4. Log out and log back in with that account. The **Admin** page appears in the sidebar.

If you used a service-account key, revoke it when you are done: Google Cloud
Console → **IAM & Admin → Service Accounts** → the `firebase-adminsdk` account →
**Keys** → delete the key. Then delete the file.

---

## Security

The app assumes an attacker has a valid account of their own and calls Firestore
and the Cloud Functions directly from the browser console. Every protection is
therefore on the server. The client-side checks only improve the user experience.

### Cloud Functions

| Protection | How |
|------------|-----|
| **Authentication required** | Every function throws `unauthenticated` if `request.auth` is missing. |
| **Owner comes only from the token** | The owner is always `request.auth.uid`. A `uid` field sent by the client is rejected as an unknown field. |
| **Strict input allow-list** | `request.data` must be a plain object. Unknown fields are rejected. `title` is a trimmed string of 1–100 characters; `description` is a string of 0–500 characters; `taskId` must match `/^[A-Za-z0-9]{1,128}$/` (this blocks paths such as `../rateLimits/x`); `completed` must be a boolean. Control characters are rejected. Any failure gives `invalid-argument`. |
| **Priority allow-list** | `priority` must be exactly `"Low"`, `"Medium"` or `"High"`. Anything else, such as `"Urgent"`, `"high"`, `3` or `null`, gives `invalid-argument`. If it is omitted on create, the server stores `"Medium"`. |
| **Ownership check in a transaction** | `toggleTask`, `editTask` and `deleteTask` read the task inside a Firestore transaction. If it does not exist **or** belongs to someone else, they throw `not-found`. The same error for both cases means an attacker cannot tell whether another user's task ID exists. |
| **Summary scoped to the caller** | Every `count()` query in `getTaskSummary` is filtered by `request.auth.uid`, and the function accepts no input, so a caller cannot ask for another user's numbers. `count()` aggregation never downloads documents. |
| **Admin from custom claims only** | `getAdminStats` checks `request.auth.token.admin === true`. The claim lives inside the signed ID token and can only be set with the Admin SDK (`scripts/setAdmin.js`, run locally by the project owner). A role sent by the client, or stored in any document, is ignored. There is no public function that grants admin. Non-admins get `permission-denied`. |
| **Admin data minimised** | `getAdminStats` returns aggregate numbers only: no task titles, descriptions, emails or uids. |
| **Server-controlled fields** | `uid`, `completed` (on create), `createdAt` and `updatedAt` are set only by the server, using `FieldValue.serverTimestamp()`. |
| **Task limit** | At most 200 tasks per user, counted inside the create transaction (`resource-exhausted`). |
| **Rate limits** | Per user per minute: 30 write calls and 30 summary/admin calls, each tracked in `rateLimits/{uid}` and updated in a transaction (`resource-exhausted`). |
| **No internal details leak** | Unexpected errors are logged with `logger.error` and the client only receives `internal: "Something went wrong."`. Functions return only the minimum data. |
| **Resource limits** | `maxInstances: 10` caps cost if someone floods the functions. |
| **App Check ready** | `enforceAppCheck` is in the function options and set to `false`. The comment in `functions/index.js` explains how to enable it. |

### Firestore Security Rules

| Rule | Effect |
|------|--------|
| `tasks/{taskId}`: `allow get, list` only if signed in **and** `resource.data.uid == request.auth.uid` | Students can read only their own tasks. A query without `where("uid", "==", myUid)` is rejected as a whole. |
| `tasks/{taskId}`: `allow create, update, delete: if false` | The browser can never write tasks directly, so it cannot bypass the priority allow-list or any other check. |
| `rateLimits/{uid}`: `allow read, write: if false` | Rate-limit counters cannot be read or reset by clients. |
| `match /{document=**}`: `allow read, write: if false` | Default deny for every other path, so a "roles" document could never be written by a client either. |

Cloud Functions use the Admin SDK, which bypasses the rules. That is why all the
validation and ownership checks above live in the functions.

### Front end

- Task text is rendered by React as plain text. `dangerouslySetInnerHTML` is
  never used, so a title such as `<img src=x onerror=alert(1)>` is shown
  literally and never executed.
- The **Admin** link appears only when the ID token has `admin: true`. This is
  for convenience only; the server checks the claim again on every call.
- The `onSnapshot` listener is unsubscribed on unmount and **before** sign-out.
- The dashboard query always includes `where("uid", "==", user.uid)`.
- Error messages come from a fixed map; raw Firebase errors are not shown.

---

## Test plan

### Functional tests

| # | Test | Expected result |
|---|------|-----------------|
| F1 | Register with an invalid email, a 5-character password, or mismatched passwords | Inline field errors; no account created |
| F2 | Register with a valid email and an 8+ character password | Dashboard opens with "Hi, *email*" |
| F3 | Register again with the same email | "An account with this email already exists…" |
| F4 | Log in with a wrong password | "Incorrect email or password." |
| F5 | Reload the page while logged in | "Checking your session…" then the dashboard |
| F6 | Add a task with an empty title | "Please enter a task title."; nothing is sent |
| F7 | Add a task with a title, description and **High** priority | It appears at the top with a red **High** badge; Total and Pending go up by 1; toast |
| F8 | Add a task without changing the priority | It gets an amber **Medium** badge |
| F9 | Tick the checkbox | Task is struck through; Completed +1 and Pending −1; toast |
| F10 | Edit a task (pencil): change title and priority, then Save | Title and badge update; "Task updated" toast. Escape or Cancel discards. |
| F11 | Tasks page: priority filter **High**, then sort **Priority (High → Low)** | Only High tasks show; with *All*, High tasks come first, then Medium, then Low |
| F12 | Delete a task | Confirmation dialog; Cancel keeps it; Delete removes it; toast |
| F13 | Profile → **Refresh summary** | Totals and per-priority counts match the task list |
| F14 | Normal account | No **Admin** link in the sidebar |
| F15 | Admin account (after `setAdmin.js` and re-login) | **Admin** link appears; page shows user and task totals, no task titles |
| F16 | Open the app in two tabs and add a task in one | It appears in the other tab without a reload (real time) |
| F17 | Log out | Confirmation dialog, then the Login screen |
| F18 | Resize to phone width | Bottom navigation appears; layout fits with no horizontal scrolling |

### Security tests

See **[SECURITY_TESTS.md](SECURITY_TESTS.md)** for browser-console attacks
(cross-user access, direct writes, unfiltered queries, oversized input, injected
`uid`, invalid priority such as `"Urgent"`, a normal user calling
`getAdminStats`, rate limiting), each with its expected error.

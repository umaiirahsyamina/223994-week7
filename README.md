# Student Task Web App

**SSE3308 Web Application Development: Assignment**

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
| **Task operations** | Add (title required, description optional), mark complete or incomplete with a checkbox, edit the title and description inline, delete with a confirmation dialog. Buttons show loading and disabled states while a call runs. Success and error toasts. |
| **Tasks page** | Filter by All, Pending or Completed, and search by title or description. |
| **Profile page** | Email, UID, account dates, and a short explanation of how the data is protected. |
| **Responsive UI** | Sidebar on desktop and tablet; top bar with bottom navigation on mobile. Light and dark mode follow the system setting. |

---

## Architecture: how Authentication, Firestore and Cloud Functions work together

```
 Browser (React)                                      Firebase
 ───────────────                                      ────────
 Login / Register ──── email + password ───────────►  Authentication
        ◄──────────── signed ID token (uid) ─────────
                                                         │
 Dashboard                                               │ token is attached to
   READ  onSnapshot(tasks where uid == me,               │ every request below
         orderBy createdAt desc) ──────────────────►  Cloud Firestore
                                                       └ Security Rules: allow read only if
                                                         resource.data.uid == request.auth.uid
                                                       └ all browser writes denied

   WRITE httpsCallable("createTask" | "toggleTask" ──► Cloud Functions (asia-southeast1)
         | "updateTask" | "deleteTask")                1. verify token (request.auth)
                                                       2. per-user rate limit
                                                       3. validate input (allow-list)
                                                       4. ownership check in a transaction
                                                       5. write with the Admin SDK ──► Firestore
        ◄──────────── onSnapshot pushes the change ───────────────────────────────────┘
```

1. **Authentication** signs the student in and gives the browser an ID token
   containing their `uid`. The Firebase SDK sends this token automatically with
   every Firestore request and every callable function call.
2. **Firestore (reads)**: the dashboard subscribes to
   `tasks where uid == currentUser.uid orderBy createdAt desc`. The Security
   Rules let a document be read only when its `uid` equals the caller's `uid`.
3. **Cloud Functions (writes)**: the rules forbid every write from the browser.
   All changes go through four callable functions that check the token, validate
   the input, verify ownership and then write with the Admin SDK.
4. **Real-time loop**: when a function writes to Firestore, the dashboard's
   `onSnapshot` listener receives the change and the UI updates immediately.

### Data model: collection `tasks`

| Field | Type | Set by |
|-------|------|--------|
| `uid` | string | Server, from `request.auth.uid` |
| `title` | string, 1–100 characters, trimmed | Client input, validated by the server |
| `description` | string, 0–500 characters | Client input, validated by the server |
| `completed` | boolean | Server (`false` on create; changed by `toggleTask`) |
| `createdAt` | timestamp | Server (`FieldValue.serverTimestamp()`) |
| `updatedAt` | timestamp | Server (`FieldValue.serverTimestamp()`) |

The `rateLimits/{uid}` collection stores per-user write counters. Only the server can access it.

### Cloud Functions (`functions/index.js`)

| Function | Request data | Returns |
|----------|--------------|---------|
| `createTask` | `{ title, description? }` | `{ id }` |
| `toggleTask` | `{ taskId, completed? }`: sets `completed` if sent, otherwise flips it | `{ completed }` |
| `updateTask` | `{ taskId, title, description? }` | `{ ok: true }` |
| `deleteTask` | `{ taskId }` | `{ ok: true }` |

---

## Folder structure

```
223994-week7/
├── firebase.json              Firebase project config (Firestore + Functions)
├── firestore.rules            Firestore Security Rules (default deny)
├── firestore.indexes.json     Composite index: tasks (uid ASC, createdAt DESC)
├── functions/
│   ├── index.js               Callable functions: createTask, toggleTask, updateTask, deleteTask
│   └── package.json
├── src/
│   ├── firebase.js            Firebase initialisation (Auth, Firestore, Functions in asia-southeast1)
│   ├── main.jsx               React entry point
│   ├── App.jsx                Auth state listener → Login or Dashboard
│   ├── devtools.js            Dev-only console helper for SECURITY_TESTS.md (not in production builds)
│   ├── index.css              All styles (design tokens in :root)
│   ├── lib/
│   │   ├── tasksApi.js        Wrappers around the callable functions (the only write path)
│   │   ├── validation.js      Client-side checks (UX only)
│   │   └── errors.js          Firebase error code → friendly message
│   ├── pages/
│   │   ├── Login.jsx          Login / Register views
│   │   └── Dashboard.jsx      App shell, live task listener, task actions, dialogs, toasts
│   ├── views/
│   │   ├── Overview.jsx       Greeting, progress, summary cards, recent tasks
│   │   ├── TasksView.jsx      Full task list with filters and search
│   │   └── Profile.jsx        Account details and security explanation
│   └── components/
│       ├── AddTaskForm.jsx    Title + optional description
│       ├── TaskList.jsx       Task rows: checkbox, inline edit, delete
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
end talks to the **deployed** Firestore and Cloud Functions, so deploy them first
(see below).

## Deploy

```bash
firebase deploy --only functions,firestore:rules,firestore:indexes
```

The composite index can take a few minutes to build. Until it is ready, the
dashboard shows "The task index is still being built". Check progress in
**Firestore → Indexes**.

To build the front end for hosting: `npm run build` (output in `dist/`).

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
| **Ownership check in a transaction** | `toggleTask`, `updateTask` and `deleteTask` read the task inside a Firestore transaction. If it does not exist **or** belongs to someone else, they throw `not-found`. The same error for both cases means an attacker cannot tell whether another user's task ID exists. |
| **Server-controlled fields** | `uid`, `completed` (on create), `createdAt` and `updatedAt` are set only by the server, using `FieldValue.serverTimestamp()`. |
| **Task limit** | At most 200 tasks per user, counted inside the create transaction (`resource-exhausted`). |
| **Rate limit** | At most 30 write calls per user per minute, tracked in `rateLimits/{uid}` and updated in a transaction (`resource-exhausted`). |
| **No internal details leak** | Unexpected errors are logged with `logger.error` and the client only receives `internal: "Something went wrong."`. Functions return only the minimum data (`{ id }`, `{ completed }`, `{ ok }`). |
| **Resource limits** | `maxInstances: 10` caps cost if someone floods the functions. |
| **App Check ready** | `enforceAppCheck` is in the function options and set to `false`. The comment in `functions/index.js` explains how to enable it. |

### Firestore Security Rules

| Rule | Effect |
|------|--------|
| `tasks/{taskId}`: `allow get, list` only if signed in **and** `resource.data.uid == request.auth.uid` | Students can read only their own tasks. A query without `where("uid", "==", myUid)` is rejected as a whole. |
| `tasks/{taskId}`: `allow create, update, delete: if false` | The browser can never write tasks directly. |
| `rateLimits/{uid}`: `allow read, write: if false` | Rate-limit counters cannot be read or reset by clients. |
| `match /{document=**}`: `allow read, write: if false` | Default deny for every other path. |

Cloud Functions use the Admin SDK, which bypasses the rules. That is why all the
validation and ownership checks above live in the functions.

### Front end

- Task text is rendered by React as plain text. `dangerouslySetInnerHTML` is
  never used, so a title such as `<img src=x onerror=alert(1)>` is shown
  literally and never executed.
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
| F7 | Add a task with a title and description | It appears at the top; Total and Pending go up by 1; "Task added" toast |
| F8 | Tick the checkbox | Task is struck through; Completed +1 and Pending −1; toast |
| F9 | Edit a task's title (pencil → Save) | Title updates; "Task updated" toast. Escape or Cancel discards. |
| F10 | Delete a task | Confirmation dialog; Cancel keeps it; Delete removes it; toast |
| F11 | Open the app in two tabs and add a task in one | It appears in the other tab without a reload (real time) |
| F12 | Log out | Confirmation dialog, then the Login screen |
| F13 | Resize to phone width | Bottom navigation appears; layout fits with no horizontal scrolling |

### Security tests

See **[SECURITY_TESTS.md](SECURITY_TESTS.md)** for browser-console attacks
(cross-user access, direct writes, unfiltered queries, oversized input, injected
`uid`, rate limiting), each with its expected error.

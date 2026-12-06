# Security Tests: Student Task Web App

These attacks show that a logged-in student **cannot** read or change another
student's tasks, write to the database, send invalid data, or use admin
features, even by calling Firebase directly from the browser console.

## Before you start

1. Deploy the backend:
   `firebase deploy --only functions,firestore:rules,firestore:indexes`
2. Run the app with `npm run dev` and open it in the browser.
3. Open DevTools (F12) → **Console**. In development mode the app exposes the
   Firebase SDK as `window.__fb` (see `src/devtools.js`). This is only for
   testing: a real attacker could load the SDK and the public config themselves,
   so it does not weaken security.

Paste this helper once per page load:

```js
const { auth, db, functions, fs, fn } = window.__fb;
const call = (name, data) => fn.httpsCallable(functions, name)(data)
  .then(r => console.log("✅ SUCCEEDED", r.data))
  .catch(e => console.log("🛡️ BLOCKED:", e.code, "-", e.message));
const tryFs = p => p
  .then(r => console.log("✅ SUCCEEDED (unexpected for an attack)", r))
  .catch(e => console.log("🛡️ BLOCKED:", e.code, "-", e.message));
console.log("Signed in as", auth.currentUser?.email, auth.currentUser?.uid);
```

## Setup: two accounts

1. Register **User A** and add a task, for example "A's secret task".
2. Still as User A, copy the task's ID:

   ```js
   const mine = await fs.getDocs(fs.query(fs.collection(db, "tasks"),
     fs.where("uid", "==", auth.currentUser.uid)));
   mine.docs.forEach(d => console.log(d.id, "→", d.data().title, d.data().priority));
   ```

   Save the ID; it is called `A_TASK_ID` below.
3. Log out and register (or log in as) **User B**, a normal account (not an
   admin). Paste the helper again, then:

   ```js
   const A_TASK_ID = "paste-A's-task-id-here";
   ```

Run the tests as **User B** unless a test says otherwise. The rate limit is 30
write calls per minute. If you get `resource-exhausted` while working through
the list, wait one minute and continue.

---

## 1. Cross-user access through Cloud Functions

| # | Attack | Snippet | Expected |
|---|--------|---------|----------|
| 1a | B marks A's task complete | `call("toggleTask", { taskId: A_TASK_ID })` | `functions/not-found - Task not found.` |
| 1b | B edits A's task | `call("editTask", { taskId: A_TASK_ID, title: "hacked" })` | `functions/not-found - Task not found.` |
| 1c | B changes A's task priority | `call("editTask", { taskId: A_TASK_ID, title: "x", priority: "Low" })` | `functions/not-found - Task not found.` |
| 1d | B deletes A's task | `call("deleteTask", { taskId: A_TASK_ID })` | `functions/not-found - Task not found.` |
| 1e | Old function name | `call("updateTask", { taskId: A_TASK_ID, title: "x" })` | `functions/not-found` or `functions/internal` (the function no longer exists) |

The error is the same as for a task ID that does not exist
(`call("deleteTask", { taskId: "doesNotExist123" })`), so B cannot even confirm
that A's task exists. Log back in as A afterwards: the task is unchanged.

## 2. Writing to Firestore directly (bypassing the functions)

| # | Attack | Snippet | Expected |
|---|--------|---------|----------|
| 2a | Create a task directly | `tryFs(fs.addDoc(fs.collection(db, "tasks"), { uid: auth.currentUser.uid, title: "direct", completed: false }))` | `permission-denied - Missing or insufficient permissions.` |
| 2b | Create a task with an invalid priority directly | `tryFs(fs.addDoc(fs.collection(db, "tasks"), { uid: auth.currentUser.uid, title: "x", priority: "Urgent" }))` | `permission-denied` |
| 2c | Overwrite A's task | `tryFs(fs.updateDoc(fs.doc(db, "tasks", A_TASK_ID), { title: "hacked" }))` | `permission-denied` |
| 2d | Delete A's task | `tryFs(fs.deleteDoc(fs.doc(db, "tasks", A_TASK_ID)))` | `permission-denied` |
| 2e | Update **your own** task directly | First get one of B's IDs (setup step 2 as B), then `tryFs(fs.updateDoc(fs.doc(db, "tasks", "<B's task id>"), { priority: "Urgent" }))` | `permission-denied`: even your own tasks can only be changed through the functions |
| 2f | Steal ownership with setDoc | `tryFs(fs.setDoc(fs.doc(db, "tasks", A_TASK_ID), { uid: auth.currentUser.uid, title: "mine now" }))` | `permission-denied` |
| 2g | Give yourself a role document | `tryFs(fs.setDoc(fs.doc(db, "users", auth.currentUser.uid), { role: "admin", admin: true }))` | `permission-denied` (catch-all rule; roles are never read from documents anyway) |

## 3. Reading other users' data

| # | Attack | Snippet | Expected |
|---|--------|---------|----------|
| 3a | Query all tasks with no uid filter | `tryFs(fs.getDocs(fs.collection(db, "tasks")))` | `permission-denied` |
| 3b | Query A's tasks by A's uid | `tryFs(fs.getDocs(fs.query(fs.collection(db, "tasks"), fs.where("uid", "==", "<A's uid from the Profile page>"))))` | `permission-denied` |
| 3c | Read A's task by ID | `tryFs(fs.getDoc(fs.doc(db, "tasks", A_TASK_ID)))` | `permission-denied` |
| 3d | Count everyone's tasks from the browser | `tryFs(fs.getCountFromServer(fs.collection(db, "tasks")))` | `permission-denied` |
| 3e | Read the rate-limit counters | `tryFs(fs.getDoc(fs.doc(db, "rateLimits", auth.currentUser.uid)))` | `permission-denied` |
| 3f | Ask getTaskSummary for A's numbers | `call("getTaskSummary", { uid: "<A's uid>" })` | `functions/invalid-argument - Unknown field: uid` |
| 3g | getTaskSummary normally | `call("getTaskSummary")` | ✅ Succeeds, with counts for **B's own tasks only** (compare with B's task list) |

## 4. Malicious input to the functions

| # | Attack | Snippet | Expected |
|---|--------|---------|----------|
| 4a | 5,000-character title | `call("createTask", { title: "A".repeat(5000) })` | `functions/invalid-argument - Title must contain 1-100 characters.` |
| 4b | Inject a `uid` to create a task as A | `call("createTask", { title: "x", uid: "<A's uid>" })` | `functions/invalid-argument - Unknown field: uid` |
| 4c | Inject server fields | `call("createTask", { title: "x", completed: true, createdAt: 0 })` | `functions/invalid-argument - Unknown field: completed` |
| 4d | Empty or whitespace title | `call("createTask", { title: "   " })` | `functions/invalid-argument` |
| 4e | Non-string title (NoSQL-style object) | `call("createTask", { title: { "$gt": "" } })` | `functions/invalid-argument - Title must be text.` |
| 4f | 501-character description | `call("createTask", { title: "x", description: "d".repeat(501) })` | `functions/invalid-argument - Description must be at most 500 characters.` |
| 4g | Path-traversal task ID | `call("deleteTask", { taskId: "../rateLimits/" + auth.currentUser.uid })` | `functions/invalid-argument - Invalid task ID.` |
| 4h | Wrong type for `completed` | `call("toggleTask", { taskId: A_TASK_ID, completed: "yes" })` | `functions/invalid-argument - Completed must be true or false.` |
| 4i | Array instead of object | `call("createTask", ["x"])` | `functions/invalid-argument - Request data must be an object.` |
| 4j | HTML/script in a title (XSS) | `call("createTask", { title: "<img src=x onerror=alert('xss')>" })` | ✅ Succeeds, but the dashboard shows the text **literally** and no alert appears (React escapes it). Delete the task afterwards. |

## 5. Priority allow-list

| # | Attack | Snippet | Expected |
|---|--------|---------|----------|
| 5a | **Priority "Urgent" on create** | `call("createTask", { title: "x", priority: "Urgent" })` | `functions/invalid-argument - Priority must be one of: Low, Medium, High.` |
| 5b | **Priority "Urgent" on edit** (your own task) | `call("editTask", { taskId: "<B's task id>", title: "x", priority: "Urgent" })` | `functions/invalid-argument - Priority must be one of: Low, Medium, High.` |
| 5c | Wrong case | `call("createTask", { title: "x", priority: "high" })` | `functions/invalid-argument` (the allow-list is case-sensitive) |
| 5d | Number / null / object | `call("createTask", { title: "x", priority: 3 })`, `{ ..., priority: null }`, `{ ..., priority: { "$ne": "" } }` | `functions/invalid-argument` |
| 5e | Valid priority | `call("createTask", { title: "Priority test", priority: "High" })` | ✅ Succeeds; the task appears with a red **High** badge |
| 5f | Omitted priority | `call("createTask", { title: "Default test" })` | ✅ Succeeds; the server stores **Medium** |

## 6. Admin role (custom claims)

| # | Attack | Snippet | Expected |
|---|--------|---------|----------|
| 6a | **Normal user calls getAdminStats** | `call("getAdminStats")` | `functions/permission-denied - Admins only.` |
| 6b | Claim to be admin in the request | `call("getAdminStats", { admin: true, role: "admin" })` | `functions/permission-denied - Admins only.` (the claim is read from the verified token, not the request) |
| 6c | Look for a way to grant admin | `call("setAdmin", { email: auth.currentUser.email })` | `functions/not-found` or `functions/internal`: no such function exists |
| 6d | Check your own token's claims | `(await auth.currentUser.getIdTokenResult(true)).claims.admin` | `undefined` for a normal user. The token is signed by Google, so editing it in the browser invalidates it. |
| 6e | Show the Admin page from DevTools | Edit React state or the DOM to reveal the Admin page | The page loads, but its `getAdminStats` call fails with "Your account does not have admin access." The server decides, not the UI. |
| 6f | *(As an admin, after `node scripts/setAdmin.js <email>` and re-login)* `call("getAdminStats")` | | ✅ Succeeds: `{ totalUsers, totalTasks, completed, pending, byPriority, averageTasksPerUser }`. Numbers only: no titles, emails or uids. |

## 7. Unauthenticated calls

```js
await window.__fb.authSdk.signOut(auth);
call("createTask", { title: "anonymous" });   // functions/unauthenticated - Please log in first.
call("getTaskSummary");                       // functions/unauthenticated
call("getAdminStats");                        // functions/unauthenticated
tryFs(fs.getDocs(fs.collection(db, "tasks"))); // permission-denied
```

## 8. Rate limiting

Writes and summary/admin reads have **separate** limits of 30 calls per user per
minute. Every call counts, including failed attack calls. **Wait one minute after
the earlier tests**, then run this loop. It uses fake task IDs, so no data is changed:

```js
for (let i = 1; i <= 32; i++) {
  await fn.httpsCallable(functions, "deleteTask")({ taskId: "fake" + i })
    .then(() => console.log(i, "ok"))
    .catch(e => console.log(i, e.code));
}
// Expected: calls 1-30 → functions/not-found
//           calls 31+  → functions/resource-exhausted
```

`call("getTaskSummary")` still works straight afterwards, because reads have
their own limit. Wait one minute and normal use works again. Other users are not
affected.

## 9. Task limit (200 tasks per user)

Not practical to demo live: creating 200 tasks would also hit the rate limit.
The check is in `createTask` in `functions/index.js` (`MAX_TASKS_PER_USER`). It
counts the user's tasks inside the create transaction and throws
`resource-exhausted` at 200.

---

## Summary of expected results

| Category | Result |
|----------|--------|
| Another user's task through a function | `not-found` |
| Any direct Firestore write | `permission-denied` |
| Reading tasks that are not yours, or other collections | `permission-denied` |
| Bad, oversized or extra input, including priority `"Urgent"` | `invalid-argument` |
| Normal user calling `getAdminStats` | `permission-denied` |
| Not logged in | `unauthenticated` / `permission-denied` |
| More than 30 writes (or 30 reads) per minute | `resource-exhausted` |

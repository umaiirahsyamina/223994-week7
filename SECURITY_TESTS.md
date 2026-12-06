# Security Tests: Student Task Web App

These attacks show that a logged-in student **cannot** read or change another
student's tasks, or write to the database, even by calling Firebase directly
from the browser console.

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
  .then(r => console.log("✅ SUCCEEDED (unexpected for an attack)", r.data))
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
   mine.docs.forEach(d => console.log(d.id, "→", d.data().title));
   ```

   Save the ID; it is called `A_TASK_ID` below.
3. Log out and register (or log in as) **User B**. Paste the helper again, then:

   ```js
   const A_TASK_ID = "paste-A's-task-id-here";
   ```

Run tests 1–12 as **User B** unless a test says otherwise.

---

## 1. Cross-user access through Cloud Functions

| # | Attack | Snippet | Expected |
|---|--------|---------|----------|
| 1a | B marks A's task complete | `call("toggleTask", { taskId: A_TASK_ID })` | `functions/not-found - Task not found.` |
| 1b | B edits A's task | `call("updateTask", { taskId: A_TASK_ID, title: "hacked" })` | `functions/not-found - Task not found.` |
| 1c | B deletes A's task | `call("deleteTask", { taskId: A_TASK_ID })` | `functions/not-found - Task not found.` |

The error is the same as for a task ID that does not exist
(`call("deleteTask", { taskId: "doesNotExist123" })`), so B cannot even confirm
that A's task exists. Log back in as A afterwards: the task is unchanged.

## 2. Writing to Firestore directly (bypassing the functions)

| # | Attack | Snippet | Expected |
|---|--------|---------|----------|
| 2a | Create a task directly | `tryFs(fs.addDoc(fs.collection(db, "tasks"), { uid: auth.currentUser.uid, title: "direct", completed: false }))` | `permission-denied - Missing or insufficient permissions.` |
| 2b | Overwrite A's task | `tryFs(fs.updateDoc(fs.doc(db, "tasks", A_TASK_ID), { title: "hacked" }))` | `permission-denied` |
| 2c | Delete A's task | `tryFs(fs.deleteDoc(fs.doc(db, "tasks", A_TASK_ID)))` | `permission-denied` |
| 2d | Update **your own** task directly | First get one of B's IDs (setup step 2 as B), then `tryFs(fs.updateDoc(fs.doc(db, "tasks", "<B's task id>"), { completed: true }))` | `permission-denied`: even your own tasks can only be changed through the functions |
| 2e | Steal ownership with setDoc | `tryFs(fs.setDoc(fs.doc(db, "tasks", A_TASK_ID), { uid: auth.currentUser.uid, title: "mine now" }))` | `permission-denied` |

## 3. Reading other users' data

| # | Attack | Snippet | Expected |
|---|--------|---------|----------|
| 3a | Query all tasks with no uid filter | `tryFs(fs.getDocs(fs.collection(db, "tasks")))` | `permission-denied` |
| 3b | Query A's tasks by A's uid | `tryFs(fs.getDocs(fs.query(fs.collection(db, "tasks"), fs.where("uid", "==", "<A's uid from the Profile page>"))))` | `permission-denied` |
| 3c | Read A's task by ID | `tryFs(fs.getDoc(fs.doc(db, "tasks", A_TASK_ID)))` | `permission-denied` |
| 3d | Read the rate-limit counters | `tryFs(fs.getDoc(fs.doc(db, "rateLimits", auth.currentUser.uid)))` | `permission-denied` |
| 3e | Read some other collection | `tryFs(fs.getDocs(fs.collection(db, "users")))` | `permission-denied` (catch-all rule) |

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

## 5. Unauthenticated calls

```js
await window.__fb.authSdk.signOut(auth);
call("createTask", { title: "anonymous" });
// Expected: functions/unauthenticated - Please log in first.
tryFs(fs.getDocs(fs.collection(db, "tasks")));
// Expected: permission-denied
```

## 6. Rate limiting (30 write calls per minute)

Every write call counts toward the limit, including the attack calls above, even
the ones that fail. **Wait one minute after the earlier tests**, then run the loop
below. It uses fake task IDs, so no data is changed:

```js
for (let i = 1; i <= 32; i++) {
  await fn.httpsCallable(functions, "deleteTask")({ taskId: "fake" + i })
    .then(() => console.log(i, "ok"))
    .catch(e => console.log(i, e.code));
}
// Expected: calls 1-30 → functions/not-found
//           calls 31+  → functions/resource-exhausted
```

Wait one minute and normal use works again. Other users are not affected.

## 7. Task limit (200 tasks per user)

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
| Bad, oversized or extra input | `invalid-argument` |
| Not logged in | `unauthenticated` / `permission-denied` |
| More than 30 writes per minute | `resource-exhausted` |

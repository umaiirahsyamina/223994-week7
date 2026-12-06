# Demo Checklist: Student Task Web App

**Accounts:** `studenta@gmail.com` (normal student) · `223994@gmail.com` (admin)
**Time:** about 8 minutes

---

## Before the demo

- [ ] Run `npm run dev` and open <http://localhost:5173>. The console helper only exists in dev mode.
- [ ] Firebase Console → Firestore → **Indexes**: all three show **Enabled**.
- [ ] You know both passwords.
- [ ] Open DevTools (**F12**) → **Console**.
- [ ] No test calls in the last minute (the limit is 30 write calls per minute).

---

## Part 1: Features (as studenta), about 2 minutes

- [ ] **Log in** as `studenta@gmail.com`. Point out "Hi, …" and the three summary cards.
- [ ] **Add 3 tasks:**
  - "Submit lab report": **High**
  - "Revise chapter 4": **Medium**, with a description (click *+ Add a description*)
  - "Buy printer ink": **Low**
- [ ] **Tick** one task. The cards and progress ring update instantly.
- [ ] **Edit** one task (pencil icon): change the title or priority, then Save.
- [ ] **Delete** one task. Show the confirmation dialog.
- [ ] **Tasks page:** filter **High**, then sort **Priority (High → Low)**.
- [ ] **Profile page:** click **Refresh summary** (server-side `getTaskSummary`).

### Save studenta's task for the attack test

Paste **the helper** (once per page load):

```js
globalThis.D = (() => {
  const { auth, db, functions, fs, fn } = window.__fb;
  const show = (label, p) => p
    .then(r => console.log(`✅ ${label}: ALLOWED`, r?.data ?? ""))
    .catch(e => console.log(`🛡️ ${label}: BLOCKED → ${e.code}`));
  return {
    auth, db, fs,
    call: (label, name, data) => show(label, fn.httpsCallable(functions, name)(data)),
    tryFs: (label, promise) => show(label, promise),
    victimTask: () => localStorage.getItem("demoVictimTask"),
    victimUid: () => localStorage.getItem("demoVictimUid"),
  };
})();
console.log("Demo helper ready. Signed in as:", D.auth.currentUser?.email);
```

Then save one of studenta's task IDs:

```js
(async () => {
  const { auth, db, fs } = D;
  const snap = await fs.getDocs(fs.query(fs.collection(db, "tasks"), fs.where("uid", "==", auth.currentUser.uid)));
  const task = snap.docs[0];
  localStorage.setItem("demoVictimTask", task.id);
  localStorage.setItem("demoVictimUid", auth.currentUser.uid);
  console.log(`Saved studenta's task "${task.data().title}" (${task.id})`);
})();
```

- [ ] **Say:** "Remember this task: *&lt;title&gt;*. I'll try to attack it from another account."

---

## Part 2: Isolation (as 223994), about 3 minutes

- [ ] **Log out → log in** as `223994@gmail.com`.
- [ ] **Show:** none of studenta's tasks are visible. Only 223994's own tasks appear.
- [ ] Paste **the helper** again if you refreshed the page, then run **the attack**:

```js
(async () => {
  const { db, fs, auth } = D, id = D.victimTask(), uid = D.victimUid();
  console.log(`Attacker: ${auth.currentUser.email} → target task ${id}`);
  // Through Cloud Functions
  await D.call("1. Mark studenta's task complete", "toggleTask", { taskId: id });
  await D.call("2. Edit studenta's task", "editTask", { taskId: id, title: "HACKED", priority: "Low" });
  await D.call("3. Delete studenta's task", "deleteTask", { taskId: id });
  // Directly against Firestore
  await D.tryFs("4. Read studenta's task", fs.getDoc(fs.doc(db, "tasks", id)));
  await D.tryFs("5. Read ALL tasks (no uid filter)", fs.getDocs(fs.collection(db, "tasks")));
  await D.tryFs("6. Read studenta's tasks by uid", fs.getDocs(fs.query(fs.collection(db, "tasks"), fs.where("uid", "==", uid))));
  await D.tryFs("7. Overwrite studenta's task", fs.updateDoc(fs.doc(db, "tasks", id), { title: "HACKED" }));
  await D.tryFs("8. Delete studenta's task", fs.deleteDoc(fs.doc(db, "tasks", id)));
  await D.tryFs("9. Create a task directly", fs.addDoc(fs.collection(db, "tasks"), { uid: auth.currentUser.uid, title: "direct" }));
})();
```

**Expected:** every line says 🛡️ **BLOCKED**.

| Lines | Result | Why |
|-------|--------|-----|
| 1–3 | `functions/not-found` | The Cloud Function checks in a transaction that the task's `uid` matches the caller. Another user's task looks exactly like a task that doesn't exist. |
| 4–6 | `permission-denied` | Security Rules: read only if `resource.data.uid == request.auth.uid`. |
| 7–9 | `permission-denied` | Security Rules: **all** writes from the browser are blocked. Only Cloud Functions can write. |

- [ ] **Bad input** (optional, about 30 seconds):

```js
(async () => {
  await D.call("Priority 'Urgent'", "createTask", { title: "x", priority: "Urgent" });
  await D.call("5,000-character title", "createTask", { title: "A".repeat(5000) });
  await D.call("Fake uid field (create as studenta)", "createTask", { title: "x", uid: D.victimUid() });
})();
```

**Expected:** all three → `functions/invalid-argument`.

---

## Part 3: Admin role (optional), about 1 minute

- [ ] Still as **223994**: open the **Admin** page in the sidebar. It shows totals only, with no task titles or emails.
- [ ] **Say:** "Admin comes from a custom claim in the signed login token, set by a local script. There's no button or function that can grant it."
- [ ] **Log out → log in** as **studenta**. There is **no Admin link**. Paste the helper, then:

```js
D.call("Student calls getAdminStats", "getAdminStats");
```

**Expected:** 🛡️ BLOCKED → `functions/permission-denied`.

---

## Part 4: Proof nothing changed, about 30 seconds

- [ ] Still as **studenta**: the target task is **unchanged** (same title and status, not deleted).

---

## Part 5: Explain how it works, about 1 minute

Show the **Profile → "How your tasks stay private"** section (or the README's Architecture diagram) and say:

> 1. **Authentication** signs the student in and gives the browser a signed ID token containing their UID (and the admin claim for admins). It goes with every request.
> 2. **Firestore** stores the tasks. The app reads them live with `onSnapshot`, filtered by the student's UID. **Security Rules** only allow reading tasks whose `uid` matches the token, and block every write from the browser.
> 3. **Cloud Functions** make every change: create, toggle, edit and delete. Each one checks the token, rate-limits, validates the input (including the priority allow-list), and checks ownership in a transaction before writing with the Admin SDK. Then `onSnapshot` updates the screen instantly.

---

## If something goes wrong

| Problem | Fix |
|---------|-----|
| `window.__fb is undefined` | Use `npm run dev` (not a production build) and refresh the page. |
| `D is not defined` | Paste the helper again (needed after every page refresh). |
| `Too many requests` / `resource-exhausted` | Wait 1 minute. Every call counts toward the limit, even blocked ones. |
| No Admin link for 223994 | Log out and log in again so the new token includes the admin claim. |
| "Task index is still being built" | Wait until the indexes show **Enabled**, then refresh. |
| `victimTask()` returns `null` | Run the "save studenta's task" snippet as studenta first. |

**After the demo** (optional), clear the saved IDs:
`localStorage.removeItem("demoVictimTask"); localStorage.removeItem("demoVictimUid");`

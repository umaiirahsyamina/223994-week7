import { useState, useEffect, useRef, useCallback } from "react";
import { signOut } from "firebase/auth";
import { collection, query, where, orderBy, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase";
import * as tasksApi from "../lib/tasksApi";
import { functionErrorMessage, firestoreErrorMessage } from "../lib/errors";
import { HomeIcon, TasksIcon, UserIcon, LogoutIcon, PlusIcon, ShieldIcon, Logo } from "../components/Icons";
import ConfirmDialog from "../components/ConfirmDialog";
import Overview from "../views/Overview";
import TasksView from "../views/TasksView";
import Profile from "../views/Profile";
import AdminView from "../views/AdminView";

const NAV = [
  ["dashboard", "Dashboard", HomeIcon],
  ["tasks", "Tasks", TasksIcon],
  ["profile", "Profile", UserIcon],
];
const ADMIN_NAV = ["admin", "Admin", ShieldIcon];

export default function Dashboard({ user }) {
  const [tasks, setTasks] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState("dashboard");
  const [busyIds, setBusyIds] = useState([]);
  const [toast, setToast] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null); // task awaiting confirmation
  const [deleting, setDeleting] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const toastTimer = useRef();
  const unsubscribeRef = useRef(null);
  const taskInput = useRef();

  const notify = useCallback((message, type = "success") => {
    clearTimeout(toastTimer.current);
    setToast({ message, type, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  // Real-time listener for ONLY this user's tasks, newest first.
  // The where("uid", "==", user.uid) filter is required by firestore.rules.
  // Uses the composite index (uid ASC, createdAt DESC) in firestore.indexes.json.
  useEffect(() => {
    const q = query(
      collection(db, "tasks"),
      where("uid", "==", user.uid),
      orderBy("createdAt", "desc")
    );
    const unsubscribe = onSnapshot(q, snapshot => {
      setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoadError("");
      setLoaded(true);
    }, error => {
      console.error("Task listener error:", error.code);
      setLoadError(firestoreErrorMessage(error));
      setLoaded(true);
    });
    unsubscribeRef.current = unsubscribe;
    return () => {
      unsubscribe();
      unsubscribeRef.current = null;
    };
  }, [user.uid]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // Show the Admin page only if the ID token carries the custom claim admin: true.
  // This is UI only — getAdminStats re-checks the claim on the server.
  // forceRefresh=true picks up a claim granted since the last sign-in.
  useEffect(() => {
    let active = true;
    user.getIdTokenResult(true)
      .then(result => { if (active) setIsAdmin(result.claims.admin === true); })
      .catch(() => { if (active) setIsAdmin(false); });
    return () => { active = false; };
  }, [user]);

  // ---- Task actions (all writes go through Cloud Functions) ----
  const markBusy = (id, on) => setBusyIds(ids => (on ? [...ids, id] : ids.filter(x => x !== id)));

  const add = async fields => {
    try {
      await tasksApi.createTask(fields);
      notify("Task added");
      return true;
    } catch (error) {
      notify(functionErrorMessage(error), "error");
      return false;
    }
  };

  const toggle = async task => {
    markBusy(task.id, true);
    try {
      const { completed } = await tasksApi.setTaskCompleted(task.id, !task.completed);
      notify(completed ? "Marked as complete" : "Marked as incomplete");
    } catch (error) {
      notify(functionErrorMessage(error), "error");
    } finally {
      markBusy(task.id, false);
    }
  };

  const update = async (taskId, fields) => {
    try {
      await tasksApi.editTask(taskId, fields);
      notify("Task updated");
      return true;
    } catch (error) {
      notify(functionErrorMessage(error), "error");
      return false;
    }
  };

  const requestDelete = task => setPendingDelete(task);

  const confirmDelete = async () => {
    const task = pendingDelete;
    setDeleting(true);
    markBusy(task.id, true);
    try {
      await tasksApi.deleteTask(task.id);
      notify("Task deleted");
      setPendingDelete(null);
    } catch (error) {
      notify(functionErrorMessage(error), "error");
    } finally {
      setDeleting(false);
      markBusy(task.id, false);
    }
  };

  const logout = async () => {
    setLoggingOut(true);
    // Stop listening BEFORE signing out so the listener never fires without auth.
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    try {
      await signOut(auth);
    } catch {
      setLoggingOut(false);
      setConfirmLogout(false);
      notify("Could not log out. Please try again.", "error");
    }
  };

  const done = tasks.filter(t => t.completed).length;
  const stats = { total: tasks.length, done, pending: tasks.length - done };
  const displayName = user.displayName || user.email || "Student";
  const initial = displayName[0].toUpperCase();
  const actions = { add, toggle, update, requestDelete, busyIds };
  const nav = isAdmin ? [...NAV, ADMIN_NAV] : NAV;
  const currentView = view === "admin" && !isAdmin ? "dashboard" : view;

  const go = v => {
    setView(v);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const quickAdd = () => {
    setView("tasks");
    setTimeout(() => taskInput.current?.focus(), 50);
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><Logo /> <span>Task Web App</span></div>
        <nav className="side-nav" aria-label="Main">
          {nav.map(([key, label, Icon]) => (
            <button key={key} className={`nav-item${currentView === key ? " active" : ""}`} onClick={() => go(key)}
              aria-current={currentView === key ? "page" : undefined}>
              <Icon /> <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="side-user">
            <span className="avatar" aria-hidden="true">{initial}</span>
            <span className="side-email">{user.email}</span>
          </div>
          <button className="nav-item" onClick={() => setConfirmLogout(true)}><LogoutIcon /> <span>Logout</span></button>
        </div>
      </aside>

      <div className="mobile-top">
        <div className="brand"><Logo /> <span>Task Web App</span></div>
        <button className="icon-btn on-dark" onClick={() => setConfirmLogout(true)} aria-label="Logout">
          <LogoutIcon />
        </button>
      </div>

      <main className="main">
        {loadError && <div className="error banner" role="alert">{loadError}</div>}
        {!loaded ? (
          <div className="splash inline" role="status">
            <span className="spinner dark" />
            <p className="splash-text">Loading your tasks…</p>
          </div>
        ) : currentView === "dashboard" ? (
          <Overview name={displayName} tasks={tasks} stats={stats} actions={actions} onViewAll={() => go("tasks")} />
        ) : currentView === "tasks" ? (
          <TasksView tasks={tasks} stats={stats} actions={actions} inputRef={taskInput} />
        ) : currentView === "admin" ? (
          <AdminView />
        ) : (
          <Profile user={user} name={displayName} stats={stats} isAdmin={isAdmin} />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Main">
        <button className={currentView === "dashboard" ? "active" : ""} onClick={() => go("dashboard")}>
          <HomeIcon /><span>Home</span>
        </button>
        <button className={currentView === "tasks" ? "active" : ""} onClick={() => go("tasks")}>
          <TasksIcon /><span>Tasks</span>
        </button>
        <button className="fab" onClick={quickAdd} aria-label="Add task"><PlusIcon /></button>
        <button className={currentView === "profile" ? "active" : ""} onClick={() => go("profile")}>
          <UserIcon /><span>Profile</span>
        </button>
        {isAdmin && (
          <button className={currentView === "admin" ? "active" : ""} onClick={() => go("admin")}>
            <ShieldIcon /><span>Admin</span>
          </button>
        )}
      </nav>

      <ConfirmDialog open={!!pendingDelete} danger busy={deleting}
        title="Delete task?"
        message={pendingDelete ? `"${pendingDelete.title}" will be permanently deleted.` : ""}
        confirmLabel="Delete" busyLabel="Deleting…"
        onConfirm={confirmDelete} onCancel={() => setPendingDelete(null)} />

      <ConfirmDialog open={confirmLogout} busy={loggingOut}
        title="Log out?" message="You will need to log in again to see your tasks."
        confirmLabel="Logout" busyLabel="Logging out…"
        onConfirm={logout} onCancel={() => setConfirmLogout(false)} />

      {toast && (
        <div key={toast.key} className={`toast ${toast.type}`} role={toast.type === "error" ? "alert" : "status"}>
          {toast.message}
        </div>
      )}
    </div>
  );
}

import { useState, useEffect, useRef } from "react";
import { signOut } from "firebase/auth";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "../firebase";
import { HomeIcon, TasksIcon, UserIcon, LogoutIcon, PlusIcon, Logo } from "../components/Icons";
import Overview from "../views/Overview";
import TasksView from "../views/TasksView";
import Profile from "../views/Profile";

const NAV = [
  ["dashboard", "Dashboard", HomeIcon],
  ["tasks", "Tasks", TasksIcon],
  ["profile", "Profile", UserIcon],
];

export default function Dashboard({ user }) {
  const [tasks, setTasks] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState("dashboard");
  const [busyIds, setBusyIds] = useState([]);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef();
  const taskInput = useRef();

  const notify = (message, type = "info") => {
    clearTimeout(toastTimer.current);
    setToast({ message, type });
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  };

  // Read only this user's tasks in real time
  useEffect(() => {
    const q = query(collection(db, "tasks"), where("uid", "==", user.uid));
    return onSnapshot(q, snapshot => {
      setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoaded(true);
    }, error => {
      console.error("Task listener error:", error);
      setLoaded(true);
      notify("Unable to load tasks.", "error");
    });
  }, [user.uid]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const add = async title => {
    try {
      await httpsCallable(functions, "createTask")({ title });
      notify("Task added");
      return true;
    } catch (error) {
      notify(error.message, "error");
      return false;
    }
  };

  const withBusy = async (taskId, fn) => {
    setBusyIds(ids => [...ids, taskId]);
    try {
      await fn();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusyIds(ids => ids.filter(id => id !== taskId));
    }
  };

  const toggle = taskId =>
    withBusy(taskId, () => httpsCallable(functions, "toggleTask")({ taskId }));

  const remove = taskId => {
    const task = tasks.find(t => t.id === taskId);
    if (!window.confirm(`Delete "${task?.title ?? "this task"}"?`)) return;
    return withBusy(taskId, async () => {
      await httpsCallable(functions, "deleteTask")({ taskId });
      notify("Task deleted");
    });
  };

  const logout = () => {
    if (window.confirm("Log out of Task Web App?")) signOut(auth);
  };

  // Pending first, then newest first
  const sorted = [...tasks].sort((a, b) =>
    (a.completed - b.completed) || ((b.createdAt?.seconds ?? Infinity) - (a.createdAt?.seconds ?? Infinity))
  );
  const done = tasks.filter(t => t.completed).length;
  const stats = { total: tasks.length, done, pending: tasks.length - done };
  const name = user.email?.split("@")[0] ?? "Student";
  const actions = { add, toggle, remove, busyIds };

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
        <nav className="side-nav">
          {NAV.map(([key, label, Icon]) => (
            <button key={key} className={`nav-item${view === key ? " active" : ""}`} onClick={() => go(key)}
              aria-current={view === key ? "page" : undefined}>
              <Icon /> <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="side-user">
            <span className="avatar" aria-hidden="true">{name[0].toUpperCase()}</span>
            <span className="side-email">{user.email}</span>
          </div>
          <button className="nav-item" onClick={logout}><LogoutIcon /> <span>Logout</span></button>
        </div>
      </aside>

      <div className="mobile-top">
        <div className="brand"><Logo /> <span>Task Web App</span></div>
        <button className="icon-btn on-dark" onClick={logout} aria-label="Logout"><LogoutIcon /></button>
      </div>

      <main className="main">
        {!loaded ? (
          <div className="splash inline"><span className="spinner dark" /></div>
        ) : view === "dashboard" ? (
          <Overview name={name} tasks={sorted} stats={stats} actions={actions} onViewAll={() => go("tasks")} />
        ) : view === "tasks" ? (
          <TasksView tasks={sorted} stats={stats} actions={actions} inputRef={taskInput} />
        ) : (
          <Profile user={user} name={name} stats={stats} />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Main">
        <button className={view === "dashboard" ? "active" : ""} onClick={() => go("dashboard")}>
          <HomeIcon /><span>Home</span>
        </button>
        <button className={view === "tasks" ? "active" : ""} onClick={() => go("tasks")}>
          <TasksIcon /><span>Tasks</span>
        </button>
        <button className="fab" onClick={quickAdd} aria-label="Add task"><PlusIcon /></button>
        <button className={view === "profile" ? "active" : ""} onClick={() => go("profile")}>
          <UserIcon /><span>Profile</span>
        </button>
      </nav>

      {toast && <div className={`toast ${toast.type}`} role="status">{toast.message}</div>}
    </div>
  );
}

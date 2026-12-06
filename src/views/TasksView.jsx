import { useState } from "react";
import AddTaskForm from "../components/AddTaskForm";
import TaskList from "../components/TaskList";
import { SearchIcon } from "../components/Icons";
import { Stats } from "./Overview";
import { PRIORITIES, PRIORITY_RANK, priorityOf } from "../lib/validation";

const STATUS_FILTERS = [["all", "All"], ["pending", "Pending"], ["done", "Completed"]];
const SORTS = [
  ["newest", "Newest first"],
  ["oldest", "Oldest first"],
  ["priority", "Priority (High → Low)"],
];

const timeOf = t => t.createdAt?.seconds ?? Infinity; // just-created tasks count as newest

export default function TasksView({ tasks, stats, actions, inputRef }) {
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [sort, setSort] = useState("newest");
  const [search, setSearch] = useState("");

  const term = search.trim().toLowerCase();
  const filtered = tasks
    .filter(t => status === "all" || (status === "done" ? t.completed : !t.completed))
    .filter(t => priority === "all" || priorityOf(t) === priority)
    .filter(t => !term
      || t.title.toLowerCase().includes(term)
      || (t.description ?? "").toLowerCase().includes(term));

  // `tasks` arrives newest first from Firestore; sorting a copy keeps it stable.
  const visible = sort === "newest" ? filtered
    : sort === "oldest" ? [...filtered].sort((a, b) => timeOf(a) - timeOf(b))
      : [...filtered].sort((a, b) =>
        (PRIORITY_RANK[priorityOf(a)] - PRIORITY_RANK[priorityOf(b)]) || (timeOf(b) - timeOf(a)));

  const priorityCount = p => tasks.filter(t => priorityOf(t) === p).length;
  const filtering = status !== "all" || priority !== "all" || term;

  const empty = !stats.total
    ? { icon: "📝", title: "No tasks yet", text: "Add a task above to begin." }
    : filtering
      ? { icon: "🔍", title: "No matching tasks", text: "Try a different filter or search." }
      : { icon: "🎉", title: "All caught up!", text: "Every task is complete." };

  return (
    <>
      <header className="page-head">
        <h1>My Tasks</h1>
        <p>Manage, track and complete your tasks</p>
      </header>

      <Stats {...stats} />

      <section className="panel">
        <AddTaskForm onAdd={actions.add} inputRef={inputRef} idPrefix="tasks" />

        <div className="toolbar">
          <div className="filters" role="group" aria-label="Filter by status">
            {STATUS_FILTERS.map(([key, label]) => (
              <button key={key} aria-pressed={status === key}
                className={`filter${status === key ? " active" : ""}`} onClick={() => setStatus(key)}>
                {label}
                <span className="filter-count">
                  {key === "all" ? stats.total : key === "done" ? stats.done : stats.pending}
                </span>
              </button>
            ))}
          </div>
          <label className="search">
            <SearchIcon />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks"
              aria-label="Search tasks" />
          </label>
        </div>

        <div className="toolbar">
          <div className="filters priority-filters" role="group" aria-label="Filter by priority">
            {[["all", "All"], ...PRIORITIES.map(p => [p, p])].map(([key, label]) => (
              <button key={key} aria-pressed={priority === key}
                className={`filter${priority === key ? " active" : ""}`} onClick={() => setPriority(key)}>
                {key !== "all" && <span className={`priority-dot ${key.toLowerCase()}`} aria-hidden="true" />}
                {label}
                <span className="filter-count">{key === "all" ? stats.total : priorityCount(key)}</span>
              </button>
            ))}
          </div>
          <label className="sort">
            <span>Sort</span>
            <select className="field select" value={sort} onChange={e => setSort(e.target.value)}
              aria-label="Sort tasks">
              {SORTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>

        <TaskList tasks={visible} actions={actions} empty={empty} />
      </section>
    </>
  );
}

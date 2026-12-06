import { useState } from "react";
import AddTaskForm from "../components/AddTaskForm";
import TaskList from "../components/TaskList";
import { SearchIcon } from "../components/Icons";
import { Stats } from "./Overview";

const FILTERS = [["all", "All"], ["pending", "Pending"], ["done", "Completed"]];

export default function TasksView({ tasks, stats, actions, inputRef }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const term = search.trim().toLowerCase();
  const visible = tasks
    .filter(t => filter === "all" || (filter === "done" ? t.completed : !t.completed))
    .filter(t => !term
      || t.title.toLowerCase().includes(term)
      || (t.description ?? "").toLowerCase().includes(term));

  const empty = term
    ? { icon: "🔍", title: "No matches", text: `No tasks contain "${search.trim()}".` }
    : filter === "done"
      ? { icon: "🌱", title: "Nothing completed yet", text: "Tick off a task and it will show up here." }
      : filter === "pending" && stats.total
        ? { icon: "🎉", title: "All caught up!", text: "Every task is complete." }
        : { icon: "📝", title: "No tasks yet", text: "Add a task above to begin." };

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
          <div className="filters" role="tablist" aria-label="Filter tasks">
            {FILTERS.map(([key, label]) => (
              <button key={key} role="tab" aria-selected={filter === key}
                className={`filter${filter === key ? " active" : ""}`} onClick={() => setFilter(key)}>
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

        <TaskList tasks={visible} actions={actions} empty={empty} />
      </section>
    </>
  );
}

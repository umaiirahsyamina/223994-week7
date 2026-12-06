import { useState } from "react";
import { EditIcon, TrashIcon } from "./Icons";
import { PrioritySelect, PriorityBadge } from "./Priority";
import { validateTask, priorityOf, TITLE_MAX, DESCRIPTION_MAX } from "../lib/validation";

const formatDate = ts => {
  if (!ts?.toDate) return "Just now";
  return ts.toDate().toLocaleDateString(undefined, {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });
};

// All task text is rendered as plain text by React (it escapes it) —
// no dangerouslySetInnerHTML anywhere.
function TaskItem({ task, busy, onToggle, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [priority, setPriority] = useState(priorityOf(task));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const currentPriority = priorityOf(task);

  const startEdit = () => {
    setTitle(task.title);
    setDescription(task.description ?? "");
    setPriority(currentPriority);
    setError("");
    setEditing(true);
  };

  const save = async e => {
    e.preventDefault();
    const problem = validateTask(title, description);
    if (problem) {
      setError(problem);
      return;
    }
    const next = { title: title.trim(), description: description.trim(), priority };
    if (next.title === task.title && next.description === (task.description ?? "")
      && next.priority === currentPriority) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const ok = await onUpdate(task.id, next);
    setSaving(false);
    if (ok) setEditing(false);
  };

  if (editing) {
    return (
      <li className="task-item editing">
        <form className="edit-form" onSubmit={save} noValidate
          onKeyDown={e => { if (e.key === "Escape" && !saving) setEditing(false); }}>
          <div className="add-input">
            <input className={`field${error ? " invalid" : ""}`} value={title} maxLength={TITLE_MAX} autoFocus
              disabled={saving} aria-label="Task title" aria-invalid={!!error}
              onChange={e => { setTitle(e.target.value); if (error) setError(""); }} />
            <span className="counter">{title.trim().length}/{TITLE_MAX}</span>
          </div>
          <textarea className="field textarea" rows={2} value={description} maxLength={DESCRIPTION_MAX}
            disabled={saving} placeholder="Description (optional)" aria-label="Task description"
            onChange={e => setDescription(e.target.value)} />
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="edit-actions">
            <PrioritySelect id={`edit-priority-${task.id}`} value={priority} onChange={setPriority}
              disabled={saving} label="Task priority" />
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving} aria-busy={saving}>
              {saving ? <><span className="spinner" /> Saving…</> : "Save"}
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className={`task-item${task.completed ? " done" : ""}${busy ? " busy" : ""}`} aria-busy={busy}>
      <input type="checkbox" className="check" checked={!!task.completed} disabled={busy}
        onChange={() => onToggle(task)}
        aria-label={`Mark "${task.title}" as ${task.completed ? "incomplete" : "complete"}`} />
      <div className="task-body">
        <div className="task-title">{task.title}</div>
        {task.description && <p className="task-desc">{task.description}</p>}
        <div className="task-meta">{formatDate(task.createdAt)}</div>
      </div>
      <PriorityBadge priority={currentPriority} />
      <span className={`badge status ${task.completed ? "done" : "pending"}`}>
        {task.completed ? "Completed" : "Pending"}
      </span>
      <button className="icon-btn edit" onClick={startEdit} disabled={busy} aria-label={`Edit "${task.title}"`}>
        <EditIcon />
      </button>
      <button className="icon-btn" onClick={() => onDelete(task)} disabled={busy} aria-label={`Delete "${task.title}"`}>
        <TrashIcon />
      </button>
    </li>
  );
}

export default function TaskList({ tasks, actions, empty }) {
  if (tasks.length === 0) {
    return (
      <div className="empty">
        <div className="empty-icon" aria-hidden="true">{empty.icon}</div>
        <h3>{empty.title}</h3>
        <p>{empty.text}</p>
      </div>
    );
  }

  return (
    <ul className="task-list">
      {tasks.map(task => (
        <TaskItem key={task.id} task={task} busy={actions.busyIds.includes(task.id)}
          onToggle={actions.toggle} onUpdate={actions.update} onDelete={actions.requestDelete} />
      ))}
    </ul>
  );
}

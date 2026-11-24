import { CheckIcon, TrashIcon } from "./Icons";

const formatDate = ts => {
  if (!ts?.toDate) return "Just now";
  return ts.toDate().toLocaleDateString(undefined, {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });
};

export default function TaskList({ tasks, busyIds, onToggle, onDelete, empty }) {
  if (tasks.length === 0) {
    return (
      <div className="empty">
        <div className="empty-icon">{empty.icon}</div>
        <h3>{empty.title}</h3>
        <p>{empty.text}</p>
      </div>
    );
  }

  return (
    <ul className="task-list">
      {tasks.map(task => (
        <li key={task.id}
          className={`task-item${task.completed ? " done" : ""}${busyIds.includes(task.id) ? " busy" : ""}`}>
          <button className="check" onClick={() => onToggle(task.id)}
            aria-label={task.completed ? "Mark as incomplete" : "Mark as complete"}>
            {task.completed && <CheckIcon />}
          </button>
          <div className="task-body">
            <div className="task-title">{task.title}</div>
            <div className="task-meta">{formatDate(task.createdAt)}</div>
          </div>
          <span className={`badge ${task.completed ? "done" : "pending"}`}>
            {task.completed ? "Completed" : "Pending"}
          </span>
          <button className="icon-btn" onClick={() => onDelete(task.id)} aria-label={`Delete "${task.title}"`}>
            <TrashIcon />
          </button>
        </li>
      ))}
    </ul>
  );
}

import AddTaskForm from "../components/AddTaskForm";
import TaskList from "../components/TaskList";
import { ListIcon, DoneIcon, ClockIcon } from "../components/Icons";

function ProgressRing({ percent }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" role="img" aria-label={`${percent}% of tasks completed`}>
      <svg viewBox="0 0 110 110">
        <circle className="track" cx="55" cy="55" r={r} />
        <circle className="bar" cx="55" cy="55" r={r} strokeDasharray={c} strokeDashoffset={c - (percent / 100) * c} />
      </svg>
      <span className="pct">{percent}<small>%</small></span>
    </div>
  );
}

// Summary cards, computed from the live task list.
export function Stats({ total, done, pending }) {
  return (
    <section className="stats" aria-label="Task summary">
      <div className="stat">
        <span className="stat-icon"><ListIcon /></span>
        <div><div className="num">{total}</div><div className="label">Total tasks</div></div>
      </div>
      <div className="stat">
        <span className="stat-icon lime"><DoneIcon /></span>
        <div><div className="num">{done}</div><div className="label">Completed</div></div>
      </div>
      <div className="stat">
        <span className="stat-icon"><ClockIcon /></span>
        <div><div className="num">{pending}</div><div className="label">Pending</div></div>
      </div>
    </section>
  );
}

export default function Overview({ name, tasks, stats, actions, onViewAll }) {
  const { total, done, pending } = stats;
  const percent = total ? Math.round((done / total) * 100) : 0;
  const recent = tasks.slice(0, 5); // already newest first

  const subtitle = !total
    ? "Add your first task to get started."
    : pending === 0
      ? "Everything is done. Great work!"
      : `You have ${pending} task${pending > 1 ? "s" : ""} left to finish.`;

  return (
    <>
      <section className="hero-banner">
        <div className="hero-text">
          <span className="eyebrow">Dashboard</span>
          <h1 className="greeting">Hi, {name} 👋</h1>
          <p>{subtitle}</p>
        </div>
        <ProgressRing percent={percent} />
      </section>

      <Stats total={total} done={done} pending={pending} />

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Recent tasks</h2>
            <p className="panel-sub">Your newest tasks first</p>
          </div>
          {total > 5 && <button className="link-btn" onClick={onViewAll}>View all {total} tasks →</button>}
        </div>
        <AddTaskForm onAdd={actions.add} idPrefix="overview" />
        <TaskList tasks={recent} actions={actions}
          empty={{ icon: "📝", title: "No tasks yet", text: "Add your first task above to get started." }} />
      </section>
    </>
  );
}

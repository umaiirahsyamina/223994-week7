import AddTaskForm from "../components/AddTaskForm";
import TaskList from "../components/TaskList";
import { ListIcon, DoneIcon, ClockIcon } from "../components/Icons";

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
};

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

export function Stats({ total, done, pending }) {
  return (
    <section className="stats">
      <div className="stat">
        <span className="stat-icon"><ListIcon /></span>
        <div><div className="num">{total}</div><div className="label">Total Tasks</div></div>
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
  const upNext = tasks.filter(t => !t.completed).slice(0, 5);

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
          <h1>{greeting()}, {name}!</h1>
          <p>{subtitle}</p>
        </div>
        <ProgressRing percent={percent} />
      </section>

      <Stats total={total} done={done} pending={pending} />

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Up next</h2>
            <p className="panel-sub">Your pending tasks, newest first</p>
          </div>
          {total > 0 && <button className="link-btn" onClick={onViewAll}>View all tasks →</button>}
        </div>
        <AddTaskForm onAdd={actions.add} />
        <TaskList tasks={upNext} busyIds={actions.busyIds} onToggle={actions.toggle} onDelete={actions.remove}
          empty={total
            ? { icon: "🎉", title: "All caught up!", text: "No pending tasks. Enjoy the break." }
            : { icon: "📝", title: "No tasks yet", text: "Add a task above to begin." }} />
      </section>
    </>
  );
}

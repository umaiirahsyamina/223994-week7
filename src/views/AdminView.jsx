import { useState, useEffect, useCallback } from "react";
import { getAdminStats } from "../lib/tasksApi";
import { functionErrorMessage } from "../lib/errors";
import { PRIORITIES } from "../lib/validation";

/**
 * Admin page. It is only shown in the navigation when the ID token has
 * admin: true, but that is a UI convenience: getAdminStats checks the claim on
 * the server and rejects everyone else with "permission-denied".
 */
export default function AdminView() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true); // first load starts on mount
  const [error, setError] = useState("");

  const load = useCallback(() =>
    getAdminStats()
      .then(data => {
        setStats(data);
        setError("");
      })
      .catch(err => setError(err?.code === "functions/permission-denied"
        ? "Your account does not have admin access."
        : functionErrorMessage(err)))
      .finally(() => setLoading(false)), []);

  useEffect(() => { load(); }, [load]);

  const refresh = () => {
    setLoading(true);
    setError("");
    load();
  };

  const cards = stats && [
    ["Registered users", stats.totalUsers],
    ["Total tasks", stats.totalTasks],
    ["Completed", stats.completed],
    ["Pending", stats.pending],
    ["Avg. tasks per user", stats.averageTasksPerUser],
  ];

  return (
    <>
      <header className="page-head">
        <span className="eyebrow">Admin</span>
        <h1>System overview</h1>
        <p>Totals across all students. Numbers only: no task titles or personal details are returned.</p>
      </header>

      <section className="panel" aria-busy={loading}>
        <div className="panel-head">
          <div>
            <h2>Task statistics</h2>
            <p className="panel-sub">From the admin-only <code>getAdminStats</code> function</p>
          </div>
          <button className="btn btn-ghost" onClick={refresh} disabled={loading} aria-busy={loading}>
            {loading ? <><span className="spinner" /> Refreshing…</> : "Refresh"}
          </button>
        </div>

        {error && <div className="error" role="alert">{error}</div>}

        {stats ? (
          <>
            <div className="summary-grid admin">
              {cards.map(([label, value]) => (
                <div key={label} className="summary-cell"><span className="num">{value}</span><span>{label}</span></div>
              ))}
            </div>
            <h3 className="sub-title">All tasks by priority</h3>
            <div className="summary-grid">
              {PRIORITIES.map(p => (
                <div key={p} className="summary-cell">
                  <span className="num">{stats.byPriority[p]}</span>
                  <span><span className={`priority-dot ${p.toLowerCase()}`} aria-hidden="true" /> {p}</span>
                </div>
              ))}
            </div>
          </>
        ) : !error && (
          <div className="splash inline small-splash" role="status">
            <span className="spinner dark" />
            <p className="splash-text">Loading statistics…</p>
          </div>
        )}
      </section>
    </>
  );
}

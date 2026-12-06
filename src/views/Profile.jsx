import { useState, useEffect, useCallback } from "react";
import { CopyIcon, KeyIcon, CloudIcon, ShieldIcon } from "../components/Icons";
import { getTaskSummary } from "../lib/tasksApi";
import { functionErrorMessage } from "../lib/errors";
import { PRIORITIES } from "../lib/validation";

const fmt = s => (s ? new Date(s).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");

/** Server-side summary from the getTaskSummary Cloud Function (count() queries filtered by your uid). */
function TaskSummary() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true); // first load starts on mount
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(() =>
    getTaskSummary()
      .then(data => {
        setSummary(data);
        setUpdatedAt(new Date());
        setError("");
      })
      .catch(err => setError(functionErrorMessage(err)))
      .finally(() => setLoading(false)), []);

  useEffect(() => { load(); }, [load]);

  const refresh = () => {
    setLoading(true);
    setError("");
    load();
  };

  const max = summary ? Math.max(1, ...PRIORITIES.map(p => summary.byPriority[p])) : 1;

  return (
    <section className="panel" aria-busy={loading}>
      <div className="panel-head">
        <div>
          <h2>Task summary</h2>
          <p className="panel-sub">
            Calculated on the server by <code>getTaskSummary</code>
            {updatedAt && <> · updated {updatedAt.toLocaleTimeString(undefined, { timeStyle: "short" })}</>}
          </p>
        </div>
        <button className="btn btn-ghost" onClick={refresh} disabled={loading} aria-busy={loading}>
          {loading ? <><span className="spinner" /> Refreshing…</> : "Refresh summary"}
        </button>
      </div>

      {error && <div className="error" role="alert">{error}</div>}

      {summary ? (
        <>
          <div className="summary-grid">
            <div className="summary-cell"><span className="num">{summary.total}</span><span>Total</span></div>
            <div className="summary-cell"><span className="num">{summary.completed}</span><span>Completed</span></div>
            <div className="summary-cell"><span className="num">{summary.pending}</span><span>Pending</span></div>
          </div>
          <h3 className="sub-title">By priority</h3>
          <ul className="bars">
            {PRIORITIES.map(p => (
              <li key={p}>
                <span className="bar-label"><span className={`priority-dot ${p.toLowerCase()}`} aria-hidden="true" />{p}</span>
                <span className="bar-track">
                  <span className={`bar-fill ${p.toLowerCase()}`} style={{ width: `${(summary.byPriority[p] / max) * 100}%` }} />
                </span>
                <span className="bar-value">{summary.byPriority[p]}</span>
              </li>
            ))}
          </ul>
        </>
      ) : !error && (
        <div className="splash inline small-splash" role="status">
          <span className="spinner dark" />
          <p className="splash-text">Loading summary…</p>
        </div>
      )}
    </section>
  );
}

export default function Profile({ user, name, stats, isAdmin }) {
  const [copied, setCopied] = useState(false);
  const percent = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;

  const copyUid = async () => {
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (e.g. insecure context) – ignore
    }
  };

  return (
    <>
      <header className="page-head">
        <h1>Profile</h1>
        <p>Your account and how your data is kept private</p>
      </header>

      <section className="panel profile-card">
        <span className="avatar xl" aria-hidden="true">{name[0].toUpperCase()}</span>
        <div className="profile-main">
          <h2>{name}{isAdmin && <span className="role-badge">Admin</span>}</h2>
          <p className="muted">{user.email}</p>
          <div className="progress" aria-label={`${percent}% complete`}>
            <span style={{ width: `${percent}%` }} />
          </div>
          <p className="muted small">{stats.done} of {stats.total} tasks completed ({percent}%)</p>
        </div>
      </section>

      <TaskSummary />

      <section className="panel">
        <h2 className="section-title">Account details</h2>
        <dl className="details">
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div>
            <dt>User ID (UID)</dt>
            <dd className="uid">
              <code>{user.uid}</code>
              <button className="icon-btn subtle" onClick={copyUid} aria-label="Copy UID">
                {copied ? "✓" : <CopyIcon />}
              </button>
            </dd>
          </div>
          <div><dt>Account created</dt><dd>{fmt(user.metadata.creationTime)}</dd></div>
          <div><dt>Last sign-in</dt><dd>{fmt(user.metadata.lastSignInTime)}</dd></div>
          <div><dt>Role</dt><dd>{isAdmin ? "Admin (custom claim)" : "Student"}</dd></div>
        </dl>
      </section>

      <section className="panel">
        <h2 className="section-title">How your tasks stay private</h2>
        <ol className="flow">
          <li>
            <span className="flow-icon"><KeyIcon /></span>
            <div>
              <h3>Firebase Authentication</h3>
              <p>You sign in and receive a secure ID token tied to your UID. Admin rights exist only as a
                custom claim inside that token, set by the project owner.</p>
            </div>
          </li>
          <li>
            <span className="flow-icon"><CloudIcon /></span>
            <div>
              <h3>Cloud Functions</h3>
              <p>Every create, toggle, edit and delete runs on the server. It checks your token, limits how
                often you can call it, validates every field (including priority), and (inside a transaction)
                confirms the task's <code>uid</code> matches yours. Summaries only ever count your own tasks.</p>
            </div>
          </li>
          <li>
            <span className="flow-icon"><ShieldIcon /></span>
            <div>
              <h3>Firestore Security Rules</h3>
              <p>You can only read tasks whose <code>uid</code> equals your own. Direct writes from the
                browser, and every other collection, are blocked entirely.</p>
            </div>
          </li>
        </ol>
      </section>
    </>
  );
}

import { useState } from "react";
import { CopyIcon, KeyIcon, CloudIcon, ShieldIcon } from "../components/Icons";

const fmt = s => (s ? new Date(s).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");

export default function Profile({ user, name, stats }) {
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
          <h2>{name}</h2>
          <p className="muted">{user.email}</p>
          <div className="progress" aria-label={`${percent}% complete`}>
            <span style={{ width: `${percent}%` }} />
          </div>
          <p className="muted small">{stats.done} of {stats.total} tasks completed ({percent}%)</p>
        </div>
      </section>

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
        </dl>
      </section>

      <section className="panel">
        <h2 className="section-title">How your tasks stay private</h2>
        <ol className="flow">
          <li>
            <span className="flow-icon"><KeyIcon /></span>
            <div>
              <h3>Firebase Authentication</h3>
              <p>You sign in and receive a secure ID token tied to your UID.</p>
            </div>
          </li>
          <li>
            <span className="flow-icon"><CloudIcon /></span>
            <div>
              <h3>Cloud Functions</h3>
              <p>Every create, toggle, edit and delete runs on the server. It checks your token, limits how
                often you can write, validates every field, and (inside a transaction) confirms the task's{" "}
                <code>uid</code> matches yours.</p>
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

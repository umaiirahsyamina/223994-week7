import { useState } from "react";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { Logo } from "../components/Icons";

const friendlyError = error => {
  const map = {
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/email-already-in-use": "An account with this email already exists.",
    "auth/weak-password": "Password should be at least 6 characters.",
    "auth/missing-password": "Please enter your password.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
  };
  return map[error.code] || error.message;
};

export default function Login() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isLogin = mode === "login";

  const submit = async e => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <section className="auth-hero">
        <span className="blob b1" />
        <span className="blob b2" />
        <span className="blob b3" />

        <div className="brand">
          <Logo /> <span>Task Web App</span>
        </div>

        <div>
          <h1>Stay on top of every assignment.</h1>
          <p className="lead">
            The Student Task System keeps your coursework organised, synced in real time, and always within reach.
          </p>
        </div>

        <div className="hero-cards" aria-hidden="true">
          <div className="hero-card"><span className="dot done">✓</span><s>Submit lab report</s></div>
          <div className="hero-card"><span className="dot todo" />Revise for midterm</div>
          <div className="hero-card"><span className="dot todo" />Group project meeting</div>
        </div>
      </section>

      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <h2>{isLogin ? "Welcome back 👋" : "Create your account"}</h2>
          <p className="sub">{isLogin ? "Log in to see your tasks." : "It only takes a few seconds."}</p>

          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={isLogin} className={`tab ${isLogin ? "active" : ""}`}
              onClick={() => { setMode("login"); setError(""); }}>
              Login
            </button>
            <button type="button" role="tab" aria-selected={!isLogin} className={`tab ${!isLogin ? "active" : ""}`}
              onClick={() => { setMode("register"); setError(""); }}>
              Register
            </button>
          </div>

          <div className="group">
            <label htmlFor="email">Email</label>
            <input id="email" className="field" type="email" autoComplete="email" placeholder="you@student.edu.my"
              value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="group">
            <label htmlFor="password">Password</label>
            <input id="password" className="field" type="password" placeholder="••••••••"
              autoComplete={isLogin ? "current-password" : "new-password"}
              value={password} onChange={e => setPassword(e.target.value)} required />
          </div>

          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? <span className="spinner" /> : isLogin ? "Login" : "Create account"}
          </button>

          {error && <div className="error" role="alert">{error}</div>}
        </form>
      </section>
    </div>
  );
}

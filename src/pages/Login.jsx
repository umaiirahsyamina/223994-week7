import { useState } from "react";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { Logo } from "../components/Icons";
import { authErrorMessage } from "../lib/errors";
import { isValidEmail, PASSWORD_MIN } from "../lib/validation";

const EMPTY = { email: "", password: "", confirm: "" };

/** Client-side checks (UX only — Firebase Auth enforces the real rules). */
function validate(mode, { email, password, confirm }) {
  const errors = {};
  if (!email.trim()) errors.email = "Please enter your email address.";
  else if (!isValidEmail(email)) errors.email = "Please enter a valid email address.";

  if (!password) errors.password = "Please enter your password.";
  else if (mode === "register" && password.length < PASSWORD_MIN) {
    errors.password = `Password must be at least ${PASSWORD_MIN} characters.`;
  }

  if (mode === "register") {
    if (!confirm) errors.confirm = "Please confirm your password.";
    else if (confirm !== password) errors.confirm = "Passwords do not match.";
  }
  return errors;
}

function Field({ id, label, error, hint, ...inputProps }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="group">
      <label htmlFor={id}>{label}</label>
      <input id={id} className={`field${error ? " invalid" : ""}`} aria-invalid={!!error}
        aria-describedby={describedBy} {...inputProps} />
      {error
        ? <p id={`${id}-error`} className="field-error">{error}</p>
        : hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
    </div>
  );
}

export default function Login() {
  const [mode, setMode] = useState("login");
  const [values, setValues] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const isLogin = mode === "login";

  const switchMode = next => {
    if (next === mode || busy) return;
    setMode(next);
    setValues(v => ({ ...EMPTY, email: v.email }));
    setFieldErrors({});
    setFormError("");
  };

  const update = key => e => {
    setValues(v => ({ ...v, [key]: e.target.value }));
    if (fieldErrors[key]) setFieldErrors(fe => ({ ...fe, [key]: undefined }));
  };

  const submit = async e => {
    e.preventDefault();
    setFormError("");
    const errors = validate(mode, values);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setBusy(true);
    try {
      const email = values.email.trim();
      if (isLogin) await signInWithEmailAndPassword(auth, email, values.password);
      else await createUserWithEmailAndPassword(auth, email, values.password);
      // On success onAuthStateChanged in App.jsx shows the dashboard.
    } catch (err) {
      setFormError(authErrorMessage(err));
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
        <form className="auth-form" onSubmit={submit} noValidate>
          <h2>{isLogin ? "Welcome back 👋" : "Create your account"}</h2>
          <p className="sub">{isLogin ? "Log in to see your tasks." : "Register with your student email."}</p>

          <div className="tabs" role="tablist" aria-label="Choose login or register">
            <button type="button" role="tab" aria-selected={isLogin} className={`tab${isLogin ? " active" : ""}`}
              onClick={() => switchMode("login")}>
              Login
            </button>
            <button type="button" role="tab" aria-selected={!isLogin} className={`tab${!isLogin ? " active" : ""}`}
              onClick={() => switchMode("register")}>
              Register
            </button>
          </div>

          <Field id="email" label="Email" type="email" autoComplete="email" placeholder="you@student.upm.edu.my"
            value={values.email} onChange={update("email")} error={fieldErrors.email} disabled={busy} />

          <Field id="password" label="Password" type="password" placeholder="••••••••"
            autoComplete={isLogin ? "current-password" : "new-password"}
            hint={isLogin ? undefined : `At least ${PASSWORD_MIN} characters.`}
            value={values.password} onChange={update("password")} error={fieldErrors.password} disabled={busy} />

          {!isLogin && (
            <Field id="confirm" label="Confirm password" type="password" placeholder="••••••••"
              autoComplete="new-password" value={values.confirm} onChange={update("confirm")}
              error={fieldErrors.confirm} disabled={busy} />
          )}

          <button className="btn btn-primary" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? <><span className="spinner" /> {isLogin ? "Logging in…" : "Creating account…"}</>
              : isLogin ? "Login" : "Create account"}
          </button>

          {formError && <div className="error" role="alert">{formError}</div>}

          <p className="switch-mode">
            {isLogin ? "New here? " : "Already have an account? "}
            <button type="button" className="link-btn" onClick={() => switchMode(isLogin ? "register" : "login")}>
              {isLogin ? "Create an account" : "Log in"}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}

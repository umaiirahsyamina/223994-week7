import { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    // Returns the unsubscribe function, so the listener is removed on unmount.
    return onAuthStateChanged(auth, currentUser => {
      setUser(currentUser);
      setCheckingAuth(false);
    });
  }, []);

  if (checkingAuth) {
    return (
      <div className="splash" role="status" aria-live="polite">
        <span className="spinner" />
        <p className="splash-text">Checking your session…</p>
      </div>
    );
  }

  // `key` remounts the dashboard for a different user so no state carries over.
  return user ? <Dashboard key={user.uid} user={user} /> : <Login />;
}

export default App;

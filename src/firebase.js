import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBcNBaffHQvEWBug5I1_JAnJUAiWwjJjfw",
  authDomain: "sse3308-week6-b2950.firebaseapp.com",
  projectId: "sse3308-week6-b2950",
  appId: "1:923669478703:web:e8afe67134c181f933f5da"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
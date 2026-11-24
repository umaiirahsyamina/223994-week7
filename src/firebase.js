import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";

const firebaseConfig = {
  apiKey: "AIzaSyCjqQqCiUz6dSds7tDlGgmhUwa0RMPvbmQ",
  authDomain: "student-task-system-lab-d8d1f.firebaseapp.com",
  projectId: "student-task-system-lab-d8d1f_PROJECT_ID",
  storageBucket: "student-task-system-lab-d8d1f.firebasestorage.app",
  messagingSenderId: "1008731843093",
  appId: "1:1008731843093:web:b3802d2d46df394c2c3c1c"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app, "asia-southeast1");
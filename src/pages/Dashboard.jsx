import { useState, useEffect } from "react";
import { signOut } from "firebase/auth";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "../firebase";

export default function Dashboard({ user }) {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");

  // Read only this user's tasks in real time
  useEffect(() => {
    const q = query(collection(db, "tasks"), where("uid", "==", user.uid));
    return onSnapshot(q, snapshot => {
      setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, error => {
      console.error("Task listener error:", error);
      alert("Unable to load tasks.");
    });
  }, [user.uid]);

  const addTask = async () => {
    try {
      await httpsCallable(functions, "createTask")({ title });
      setTitle("");
    } catch (error) {
      alert(error.message);
    }
  };

  const toggleTask = async taskId => {
    try {
      await httpsCallable(functions, "toggleTask")({ taskId });
    } catch (error) {
      alert(error.message);
    }
  };

  const deleteTask = async taskId => {
    try {
      await httpsCallable(functions, "deleteTask")({ taskId });
    } catch (error) {
      alert(error.message);
    }
  };

  return (
    <main style={{ padding: 30 }}>
      <h1>Student Dashboard</h1>
      <p>Welcome, {user.email}</p>
      <button onClick={() => signOut(auth)}>Logout</button>

      <hr />
      <h2>My Tasks</h2>
      <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Enter task" />
      <button onClick={addTask}>Add Task</button>

      {tasks.map(task => (
        <div key={task.id}>
          <p>{task.title} — {task.completed ? "Completed" : "Pending"}</p>
          <button onClick={() => toggleTask(task.id)}>Toggle</button>
          <button onClick={() => deleteTask(task.id)}>Delete</button>
        </div>
      ))}
    </main>
  );
}
// The ONLY way the app writes task data (and reads summaries): callable Cloud Functions.
import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase";

const createTaskFn = httpsCallable(functions, "createTask");
const toggleTaskFn = httpsCallable(functions, "toggleTask");
const editTaskFn = httpsCallable(functions, "editTask");
const deleteTaskFn = httpsCallable(functions, "deleteTask");
const getTaskSummaryFn = httpsCallable(functions, "getTaskSummary");
const getAdminStatsFn = httpsCallable(functions, "getAdminStats");

export const createTask = ({ title, description, priority }) =>
  createTaskFn({ title, description, priority }).then(r => r.data);

export const setTaskCompleted = (taskId, completed) =>
  toggleTaskFn({ taskId, completed }).then(r => r.data);

export const editTask = (taskId, { title, description, priority }) =>
  editTaskFn({ taskId, title, description, priority }).then(r => r.data);

export const deleteTask = taskId =>
  deleteTaskFn({ taskId }).then(r => r.data);

/** { total, completed, pending, byPriority: { Low, Medium, High } } for the signed-in user only. */
export const getTaskSummary = () => getTaskSummaryFn().then(r => r.data);

/** Admin only — the server checks the admin custom claim and rejects everyone else. */
export const getAdminStats = () => getAdminStatsFn().then(r => r.data);

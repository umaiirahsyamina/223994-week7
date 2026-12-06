// The ONLY way the app writes task data: callable Cloud Functions.
import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase";

const createTaskFn = httpsCallable(functions, "createTask");
const toggleTaskFn = httpsCallable(functions, "toggleTask");
const updateTaskFn = httpsCallable(functions, "updateTask");
const deleteTaskFn = httpsCallable(functions, "deleteTask");

export const createTask = ({ title, description }) =>
  createTaskFn({ title, description }).then(r => r.data);

export const setTaskCompleted = (taskId, completed) =>
  toggleTaskFn({ taskId, completed }).then(r => r.data);

export const updateTask = (taskId, { title, description }) =>
  updateTaskFn({ taskId, title, description }).then(r => r.data);

export const deleteTask = taskId =>
  deleteTaskFn({ taskId }).then(r => r.data);

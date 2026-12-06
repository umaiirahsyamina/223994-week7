# Student Task Web App

A secure, serverless task manager built with **React (Vite)** and **Firebase**
(Authentication, Cloud Firestore and Cloud Functions).

Students register, log in, and manage their own tasks. Each student can only
see and change their own tasks.

## Features

| Area | What it does |
|------|--------------|
| Authentication | Register, log in and log out with email and password (Firebase Auth). |
| Dashboard | Greeting, progress ring, task statistics and an "Up next" list. |
| Tasks | Add tasks, mark them complete or incomplete, delete them, filter (All / Pending / Completed) and search. |
| Real-time data | Tasks update instantly through a Firestore `onSnapshot` listener. |
| Cloud Functions | `createTask`, `toggleTask` and `deleteTask` run on the server as callable functions. |
| Security | Input validation, UID checks, task ownership checks and Firestore Security Rules. |
| Profile | Shows the signed-in email, UID, account dates and how the app protects data. |
| Responsive UI | Sidebar on desktop and tablet; top bar and bottom navigation on mobile. |

## Project structure

```
src/
  firebase.js          Firebase initialisation (Auth, Firestore, Functions)
  App.jsx              Switches between Login and Dashboard based on auth state
  pages/Login.jsx      Login / Register form
  pages/Dashboard.jsx  App shell, navigation, task listener and Cloud Function calls
  views/               Overview, TasksView and Profile screens
  components/          TaskList, AddTaskForm, Icons
functions/index.js     Callable Cloud Functions (createTask, toggleTask, deleteTask)
firestore.rules        Firestore Security Rules
```

## Setup

Prerequisites: Node.js 20 or newer, and the Firebase CLI (`npm install -g firebase-tools`).

1. Install dependencies:
   ```bash
   npm install
   cd functions && npm install && cd ..
   ```
2. Log in to Firebase and select the project:
   ```bash
   firebase login
   firebase use student-task-system-lab-d8d1f
   ```
3. In the Firebase console, enable **Authentication → Email/Password**.
4. Start the development server:
   ```bash
   npm run dev
   ```
   Then open the URL that Vite prints (usually http://localhost:5173).

## Deployment

Cloud Functions require the project to be on the **Blaze** plan.

```bash
# Deploy Firestore rules and indexes
firebase deploy --only firestore

# Deploy Cloud Functions (region: asia-southeast1)
firebase deploy --only functions
```

Optionally, build the front end for hosting:

```bash
npm run build      # output goes to dist/
```

## How Authentication, Firestore and Cloud Functions work together

1. **Authentication**: The user signs in with Firebase Auth. The client SDK
   then attaches the user's ID token to every Firestore request and every
   callable function call.
2. **Reading tasks (Firestore + Rules)**: The dashboard listens to
   `tasks where uid == currentUser.uid`. The security rules only allow a read
   when `resource.data.uid == request.auth.uid`, so a user cannot read another
   user's tasks, even by changing the query.
3. **Writing tasks (Cloud Functions)**: The rules block all writes from the
   browser (`allow create, update, delete: if false`). All changes go through
   callable functions, which:
   - reject unauthenticated calls (`unauthenticated`),
   - validate input (title of 1–100 characters, non-empty task ID),
   - take the UID from the verified token (`request.auth.uid`), never from the
     client, and
   - for toggle and delete, check that the task's `uid` matches the caller
     before changing it (`not-found` otherwise).
4. **Real-time display**: When a function writes to Firestore, the
   `onSnapshot` listener pushes the change to the UI immediately.

## Demonstrating user isolation

1. Register **Account A** and add a few tasks.
2. Log out and register **Account B**. Its task list is empty, so A's tasks
   are not visible.
3. Add tasks as B. Log back in as A: only A's tasks are shown.
4. The Profile page shows each account's different UID, which is the value
   the rules and functions compare against.

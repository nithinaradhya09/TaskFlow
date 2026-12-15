# TaskFlow — Full-Stack MERN Project & Task Management Platform

TaskFlow is a full-stack project and task management web application built with the MERN stack (MongoDB, Express.js, React, Node.js). Teams and individuals can organize projects, manage tasks on an interactive Kanban board, track deadlines and priorities, collaborate via comments, and monitor workspace metrics on a real-time analytics dashboard.

## Features and Functionality

- **Authentication & Session Security:** `bcrypt` password hashing, stateless JWT access tokens stored in `HttpOnly` cookies, double-submit CSRF protection (`XSRF-TOKEN` cookie + `X-CSRF-Token` request header), Joi request validation, and project-level ownership/membership authorization guards.
- **Project Management:** Create, update, and delete projects with custom keys (`WEB`, `PLT`), auto-incrementing task keys (`WEB-1`, `WEB-2`), email collaborator invites, and cascade deletion of child tasks and comments.
- **Interactive Kanban Board & Task Management:** 3-column Kanban board (**To Do**, **In Progress**, **Completed**) with HTML5 drag-and-drop, optimistic UI updates, priority levels (`low`, `medium`, `high`, `urgent`), due dates with overdue alerts, and team member assignments.
- **Search & Multi-Criteria Filtering:** Real-time keyword search combined with filtering by priority, assignee, status, and overdue status.
- **Dashboard & Analytics:** Workspace KPI cards (Total Projects, Total Tasks, Completed, In Progress, Pending, Overdue), task distribution bars by status and priority, per-project completion bars, and upcoming deadline tracking.
- **Task Comments:** Threaded per-task discussions with author-only editing and author/admin deletion.

## Technologies Used

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router DOM, Axios, Lucide Icons
- **Backend:** Node.js, Express.js, Mongoose ODM, Joi, Helmet, Express Rate Limit, Cookie Parser
- **Database:** MongoDB (with automatic local persistent fallback in development mode)
- **Testing:** Jest, Supertest, `mongodb-memory-server` (backend), Vitest, React Testing Library (frontend)

## Application Architecture

TaskFlow uses a decoupled client-server architecture: the React SPA communicates with a versioned REST API (`/api/v1`) using cookie-based authentication (`withCredentials: true`) and CSRF header injection, while Express controllers enforce project-level RBAC before querying MongoDB via Mongoose.

```text
Taskflow/
├── client/                     # React + Vite + Tailwind CSS v4 frontend
│   ├── src/
│   │   ├── api/client.js       # Axios instance with credentials & X-CSRF-Token interceptor
│   │   ├── components/         # Shared layout and navigation shell
│   │   ├── context/            # Global AuthContext (useReducer + session hydration)
│   │   ├── pages/              # Login, Register, Dashboard, Projects, Kanban Board, Settings
│   │   └── test/               # Vitest + React Testing Library unit tests
│   └── vite.config.js          # Dev proxy (/api -> localhost:5000) & test configuration
├── server/                     # Express + Mongoose REST API
│   ├── src/
│   │   ├── config/db.js        # MongoDB connection helper (with local dev fallback)
│   │   ├── middleware/         # verifyToken, verifyCsrf, requireRole, Joi validate, errorHandler
│   │   ├── models/             # User, Project, Task, Comment Mongoose schemas
│   │   ├── routes/             # auth, projects, tasks, comments, dashboard endpoints
│   │   ├── utils/              # Project ownership & membership authorization helpers
│   │   ├── app.js              # Express app setup (imported by Supertest)
│   │   └── server.js           # HTTP server bootstrap
│   └── tests/                  # Jest + Supertest integration tests
├── docs/screenshots/           # Application UI screenshots
└── package.json                # Root workspace scripts (dev, test:backend, test:frontend, build)
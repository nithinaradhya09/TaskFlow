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

```

## Setup and Installation Instructions

### Prerequisites
- **Node.js** v18+ and **npm**
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/taskflow`) or a **MongoDB Atlas** connection string (in `development` mode, the server automatically starts a local persistent MongoDB instance if `127.0.0.1:27017` is not running)

### Installation
```bash
# 1. Clone the repository
git clone https://github.com/nithinaradhya09/TaskFlow.git
cd TaskFlow

# 2. Install root, backend, and frontend dependencies
npm install
npm --prefix server install
npm --prefix client install

# 3. Configure backend environment variables
cp server/.env.example server/.env
```

Update `server/.env` with your local configuration:
- `PORT=5000`
- `NODE_ENV=development`
- `MONGO_URI=mongodb://127.0.0.1:27017/taskflow`
- `JWT_SECRET=your_strong_random_secret_key`
- `JWT_EXPIRES_IN=15m`
- `CLIENT_URL=http://localhost:5173`

## Instructions to Run the Application

```bash
# Start both backend API (http://localhost:5000) and frontend UI (http://localhost:5173)
npm run dev

# Run backend Jest + Supertest integration tests
npm run test:backend

# Run frontend Vitest + React Testing Library unit tests
npm run test:frontend

# Create production frontend bundle
npm run build
```

## Screenshots & Demonstration

- **Live Local URLs:** Frontend at `http://localhost:5173` | Backend Health Check at `http://localhost:5000/api/v1/health`

### Analytics Dashboard
![TaskFlow Dashboard](docs/screenshots/dashboard.png)

### Interactive Kanban Board & Filters
![TaskFlow Kanban Board](docs/screenshots/kanban-board.png)

### Task Details & Comments
![TaskFlow Task Comments](docs/screenshots/task-comments.png)

## AI Development Experience (Using Code0)

I used **Code0** inside VS Code as an AI engineering partner throughout the full-stack development lifecycle of TaskFlow. Starting from an architectural implementation plan on a dedicated Code0 plan branch (`code0/c-users-mala-code0-plans-taskflow-fullstack-plan`), Code0 helped structure the monorepo, scaffold modular Express/Mongoose layers, enforce security best practices (`HttpOnly` JWT cookies + double-submit CSRF tokens), build the React Kanban UI, and verify every feature with automated integration and component tests.

### Specific Tasks Built with Code0
1. **Full-Stack Architecture & Database Schema Design:** Planned the monorepo structure (`client/` and `server/`) and designed normalized Mongoose schemas (`User`, `Project`, `Task`, `Comment`) with compound indexes, atomic task key generation, and cascade deletion hooks.
2. **Stateless `HttpOnly` JWT & Double-Submit CSRF Security:** Implemented secure cookie-based authentication (`verifyToken`), CSRF header verification (`verifyCsrf`), Joi payload validation, and project membership authorization guards to prevent IDOR vulnerabilities.
3. **Interactive Kanban Board & Multi-Criteria Filtering:** Built the React 3-column Kanban board with HTML5 drag-and-drop status updates, optimistic state transitions, real-time keyword search, priority/overdue filters, and threaded task comments.
4. **Dashboard Analytics Aggregation:** Created the `/api/v1/dashboard/summary` aggregation endpoint and frontend analytics view displaying workspace KPIs, status/priority breakdowns, project progress bars, and upcoming deadlines.
5. **Automated Test Suites & Dev Resilience:** Built 9 Jest + Supertest backend integration tests (covering auth, CSRF rejection, IDOR blocking, and CRUD workflows), 3 Vitest + React Testing Library frontend tests, and an automatic persistent MongoDB fallback for seamless local development.

# TaskFlow - Full-Stack MERN Project & Task Management Platform

TaskFlow is a full-stack project and task management web application built with the MERN stack (MongoDB, Express.js, React, Node.js). Teams and individuals can organize projects, manage tasks on an interactive Kanban board, track deadlines and priorities, collaborate via comments, and monitor workspace metrics on an analytics dashboard.

## Core Features
- **Authentication & Session Security:** bcrypt password hashing, stateless JWT tokens in HttpOnly cookies, double-submit CSRF protection (XSRF-TOKEN + X-CSRF-Token), Joi validation, and project-level ownership/membership authorization.
- **Project Management:** Create, update, and delete projects with custom keys (WEB, PLT), auto-incrementing task keys (WEB-1), email collaborator invites, and cascade deletion.
- **Kanban Board & Task Management:** Interactive 3-column Kanban board (To Do, In Progress, Completed) with HTML5 drag-and-drop, priority levels (low, medium, high, urgent), due dates, overdue alerts, and assignees.
- **Search & Filtering:** Live keyword search plus filtering by priority, assignee, status, and overdue status.
- **Dashboard & Analytics:** Summary cards, status/priority distribution bars, per-project progress bars, and upcoming deadlines.
- **Task Comments:** Threaded per-task discussions with author editing and deletion.

## Tech Stack
- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router DOM, Axios, Lucide Icons
- **Backend:** Node.js, Express.js, Mongoose ODM, Joi, Helmet, Express Rate Limit, Cookie Parser
- **Database:** MongoDB (with automatic local persistent fallback in development mode)
- **Testing:** Jest, Supertest, mongodb-memory-server (backend), Vitest, React Testing Library (frontend)

## Setup & Commands
1. Install dependencies: npm install && npm --prefix server install && npm --prefix client install
2. Copy server/.env.example to server/.env and configure PORT, MONGO_URI, JWT_SECRET, JWT_EXPIRES_IN, and CLIENT_URL.
3. Start full-stack dev servers: npm run dev
4. Run backend integration tests: npm run test:backend
5. Run frontend unit tests: npm run test:frontend
6. Build frontend for production: npm run build

## REST API Endpoints (/api/v1)
- **Auth:** POST /auth/register, POST /auth/login, POST /auth/logout, GET /auth/me, PATCH /auth/me
- **Projects:** GET /projects, POST /projects, GET /projects/:id, PATCH /projects/:id, DELETE /projects/:id, POST /projects/:id/members, DELETE /projects/:id/members/:userId
- **Tasks & Comments:** POST /projects/:projectId/tasks, GET /projects/:projectId/tasks, GET /tasks/:id, PATCH /tasks/:id, DELETE /tasks/:id, POST /tasks/:id/assign, GET /tasks/:id/comments, POST /tasks/:id/comments, PATCH /comments/:id, DELETE /comments/:id
- **Dashboard:** GET /dashboard/summary

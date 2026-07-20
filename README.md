# Employee Management System

A full-stack, role-based Employee & Team Management System built with **React 19 + Vite**, **Express.js**, **SQLite3**, and **Tailwind CSS**.

---

## 🌟 Key Features

- **Role-Based Access Control (RBAC)**: Distinct permissions and views for `Owner`, `Team Lead`, and `Employee`.
- **Attendance & Clock In/Out**: Real-time attendance logging with configurable auto-logout for stale inactive sessions.
- **Team Management**: Create teams and manage member assignments with a maximum capacity constraint (6 members per team).
- **Goal & Performance Tracking**: Set, assign, and track progress for team and individual goals.
- **Analytics & Reporting**: High-level owner metrics, monthly attendance summaries, and status tracking.
- **Automated Integration Tests**: Built-in test suite covering authentication, limits, attendance, and auto-logout rules.

---

## 🏗️ Architecture

```
Employee management/
├── api/                  # Vercel serverless entry point (api/index.js)
├── backend/              # Express REST API, SQLite database & routes
│   ├── database.db       # SQLite local database
│   ├── database.js       # Table definitions & auto-seeding
│   ├── index.js          # Express app entry point (Port 5000)
│   ├── middleware/       # JWT authentication & RBAC middleware
│   ├── routes/           # Auth, Users, Teams, Goals, Attendance, Settings routes
│   └── test_integration.js # Integration test suite
├── frontend/             # React 19 + Vite + Tailwind CSS frontend
│   ├── src/              # Views, Components, Context, and Assets
│   ├── index.html        # HTML entry point
│   └── vite.config.js    # Vite configuration with API proxying
├── package.json          # Root build & start scripts
└── vercel.json           # Vercel serverless build & routing configuration
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js**: `v18.x` or higher
- **npm**: `v9.x` or higher

### Installation

1. **Install Root & Dependencies**:
   ```bash
   # Install backend dependencies
   cd backend
   npm install

   # Install frontend dependencies
   cd ../frontend
   npm install
   ```

2. **Start Backend Server**:
   ```bash
   cd backend
   npm start
   # Server runs on http://localhost:5000
   ```

3. **Start Frontend Dev Server**:
   ```bash
   cd frontend
   npm run dev
   # Vite dev server runs on http://localhost:5173
   ```

---

## 🧪 Running Integration Tests

Ensure the backend server is running on port 5000, then execute:

```bash
cd backend
node test_integration.js
```

---

## ☁️ Deployment

### Vercel Serverless Deployment
This repository includes a pre-configured `vercel.json` for Vercel deployment:
- Backend Express API is served via Serverless Functions (`/api/*`).
- Frontend SPA is built using Vite and served statically (`/*`).

---

## 🔑 Default Credentials (Seeded)

| Role | Email | Default Password |
| :--- | :--- | :--- |
| **Owner** | `owner@company.com` | `admin123` |
| **Team Lead** | `alice@company.com` | `password123` |
| **Employee** | `bob@company.com` | `password123` |

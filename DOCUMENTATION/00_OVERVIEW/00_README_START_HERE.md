# CDT-Production (CodeAssess / SkillCodex) — Complete Codebase Documentation

> **Who is this documentation for?**
> This documentation is written specifically so a **fresher developer** can understand the **entire codebase from zero to hero** — what every file does, what every important block/line does, **what breaks if you remove it**, what is **critical vs optional**, and **how every feature works end-to-end**.

---

## Welcome! Read This First

**CDT-Production** (branded in code as **CodeAssess / SkillCodex**) is a **full-stack, Docker-sandboxed online coding assessment platform**.

Think of it like a private **HackerRank / LeetCode / Mettl** built for colleges, training institutes, and organizations:
- **Students** log in, browse assigned exams or practice exams, read instructions, write and run code in **6 languages** (Java, Python, JavaScript, C, C++, SQL) inside a **Monaco Editor** (the same editor used in VS Code), answer **MCQ (Multiple Choice Question)** tests, submit exams, see **real-time evaluation progress via Socket.IO**, view detailed results, and download **PDF scorecards**.
- **Faculty** manage assigned batches/students, exams, questions, and view results.
- **Admins** control everything: Organizations, Batches, Faculty, Students (including **bulk Excel import**), Technologies/Languages, Question Banks (Coding + MCQ), Exam Creation Wizard, live monitoring, analytics dashboards, and **DOCX / Excel exports**.

---

## Tech Stack at a Glance

| Layer | Technology | Version (from `package.json`) | Why it is used |
|---|---|---|---|
| **Backend Runtime** | Node.js (ESM `"type": "module"`) | ES Modules | Runs JavaScript on the server with `import/export` |
| **Web Framework** | Express.js | `^4.21.2` | REST API routing, middleware pipeline |
| **Database** | MongoDB + Mongoose | `^8.12.1` | Stores users, exams, questions, test cases, submissions, results |
| **Real-Time** | Socket.IO | `^4.8.1` | Live push notifications for code evaluation status, attempt completion, admin updates |
| **Auth** | JWT (`jsonwebtoken`) + `bcryptjs` | `^9.0.2` / `^2.4.3` | Stateless access token (`1h`) + refresh token (`7d`) stored in DB |
| **Validation** | Zod | `^3.24.2` | Validates incoming request bodies before controllers touch DB |
| **Security** | `helmet`, `cors`, `express-rate-limit`, `compression` | Latest | HTTP headers, cross-origin control, DDoS/brute-force protection, gzip |
| **File Handling** | `multer`, `xlsx`, `docx` | Latest | Avatar uploads, Excel bulk import/export, Word document exam/result export |
| **Email** | `nodemailer` | `^10.1.2` | SMTP email support (configured in `config/index.js`) |
| **Code Execution** | **Docker** (6 custom sandbox images) | Warm container pool | Safely compiles and executes untrusted student code with zero network & strict limits |
| **Frontend Framework** | React + Vite | `^18.3.1` / `^5.4.14` | Fast SPA (Single Page Application) with HMR |
| **Routing** | React Router DOM | `^6.29.0` | Client-side navigation & role-based route protection |
| **Styling** | Tailwind CSS + PostCSS | `^3.4.17` | Utility-first CSS + dark/light theme support |
| **Code Editor** | `@monaco-editor/react` | `^4.7.0` | VS Code-grade coding editor in the browser |
| **Charts** | `recharts` | `^2.15.1` | Admin & Student analytics charts |
| **PDF/Excel Export (UI)** | `jspdf`, `jspdf-autotable`, `xlsx` | Latest | Client-side downloadable result PDFs and spreadsheets |
| **Icons** | `lucide-react` | `^0.477.0` | Clean SVG icons |
| **HTTP Client** | `axios` | `^1.8.1` | API calls with automatic JWT attach & silent refresh interceptor |
| **Testing** | Jest + Supertest | `^29.7.0` / `^7.0.0` | Backend unit/integration tests |

---

## Documentation Folder Roadmap (Reading Order)

Read these files in order if you are brand new to the repo:

| File | What You Will Learn |
|---|---|
| **[00_README_START_HERE.md](./00_README_START_HERE.md)** | *(You are here)* Project summary, tech stack, reading order, glossary |
| **[01_PROJECT_ARCHITECTURE_AND_FEATURES.md](./01_PROJECT_ARCHITECTURE_AND_FEATURES.md)** | Complete architecture diagram, request/submission lifecycles, **all features & how to use them**, local setup guide |
| **[02_DOCKER_AND_EXECUTION_ENGINE.md](./02_DOCKER_AND_EXECUTION_ENGINE.md)** | All 6 `Dockerfile`s, `containerPool.js`, `DockerExecutionService.js`, `evaluationWorker.js`, `queueManager.js` — line-by-line |
| **[03_BACKEND_CORE_CONFIG_MIDDLEWARE.md](./03_BACKEND_CORE_CONFIG_MIDDLEWARE.md)** | `server.js`, `socket.js`, `config/index.js`, `config/db.js`, all middleware, utils, and Zod validators |
| **[04_BACKEND_DATABASE_MODELS.md](./04_BACKEND_DATABASE_MODELS.md)** | All 12 Mongoose database models + Entity-Relationship (ER) diagram + every field explained |
| **[05_BACKEND_ROUTES_AND_CONTROLLERS.md](./05_BACKEND_ROUTES_AND_CONTROLLERS.md)** | Every API route (`routes/*.js`) and every controller (`controllers/*.js`) with HTTP methods, auth rules, and side effects |
| **[06_BACKEND_SERVICES_SCRIPTS_TESTS.md](./06_BACKEND_SERVICES_SCRIPTS_TESTS.md)** | All 9 business-logic services, 5 seed/maintenance scripts, and 5 Jest test files |
| **[07_FRONTEND_CORE_SETUP_CONTEXTS.md](./07_FRONTEND_CORE_SETUP_CONTEXTS.md)** | Vite/Tailwind configs, `main.jsx`, `App.jsx`, `axios.js`, `index.css`, `ErrorBoundary`, all 4 Contexts, 3 Layouts, `utils/` |
| **[08_FRONTEND_STUDENT_PAGES.md](./08_FRONTEND_STUDENT_PAGES.md)** | All 11 Student-facing pages including the giant `CodingExamPage.jsx` |
| **[09_FRONTEND_ADMIN_PAGES.md](./09_FRONTEND_ADMIN_PAGES.md)** | All 14 Admin/Faculty management pages |
| **[10_IMPORTANCE_MATRIX_AND_INTERVIEW_GUIDE.md](./10_IMPORTANCE_MATRIX_AND_INTERVIEW_GUIDE.md)** | **Critical vs Important vs Optional** master checklist, "What breaks if deleted?", debugging guide & fresher FAQ |

---

## Importance Legend (Used Everywhere in These Docs)

Every major file, function, and code block is tagged with one of these levels:

- **`[CRITICAL]`** — The app **will crash, fail to boot, or have a severe security vulnerability** if this is missing or broken. Do not remove.
- **`[IMPORTANT]`** — Core feature breaks or degrades badly without this (e.g., real-time updates stop, pagination breaks, exports fail).
- **`[SUPPORTING / OPTIONAL]`** — Nice-to-have UX, logging, auto-seeding, or backward-compatibility helper. Safe to tweak or skip while learning core logic first.

---

## Quick Glossary for Fresher Developers

- **ESM (ECMAScript Modules)**: Using `import x from './y.js'` instead of `require('./y')`. Enabled by `"type": "module"` in `package.json`. Note that in Node.js ESM you **must include `.js`** in relative imports.
- **JWT (JSON Web Token)**: A signed string returned on login proving who you are (`userId`, `role`). The frontend sends it in the header `Authorization: Bearer <token>`.
- **Refresh Token**: A longer-lived token (`7d`) stored in MongoDB (`RefreshToken` collection). When the short access token (`1h`) expires, Axios automatically asks the backend for a new access token without logging the user out.
- **Middleware**: A function in Express with `(req, res, next)` that runs *before* your controller (e.g., checking JWT, rate limiting, validating body).
- **Mongoose Schema / Model**: A blueprint defining what fields a MongoDB document has, its data types, defaults, indexes, and validation rules.
- **Controller vs Service**:
  - **Controller**: Handles HTTP (`req`, `res`, status codes, extracting `req.params`/`req.body`).
  - **Service**: Contains the actual business logic and database queries.
- **Warm Container Pool**: Instead of running `docker run` every time a student clicks "Run Code" (which takes 1–3 seconds), this backend starts 1+ containers **once at boot** per language and keeps them sleeping (`sleep infinity`). Each student submission runs via `docker exec` in milliseconds inside its own temporary folder `/sandbox/<uuid>`.
- **Socket.IO Room**: A named channel on the WebSocket server (e.g., `user:<id>`, `attempt:<id>`, `admin-room`, `faculty-room`). Only sockets that joined that room receive those events.
- **tmpfs**: A temporary filesystem stored **in RAM** inside the Docker container (`/tmp` and `/sandbox`), so student code executes super fast and cannot permanently pollute disk.
- **CORS**: Cross-Origin Resource Sharing — lets the frontend on `localhost:5173` call the backend API on `localhost:5000`.
- **RBAC**: Role-Based Access Control — separating permissions for `ADMIN`, `FACULTY`, and `STUDENT`.

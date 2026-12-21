# 01 — Project Architecture, Features & Setup Guide

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (React 18 + Vite + Tailwind)"]
        Browser["Browser (Student / Faculty / Admin)"]
        Monaco["Monaco Code Editor"]
        Axios["Axios Client + Auto JWT Refresh"]
        SockClient["Socket.IO Client"]
    end

    subgraph Backend["Backend (Node.js + Express + Socket.IO)"]
        Server["server.js (HTTP + Middleware)"]
        Routes["Express Routes (/api/*)"]
        Controllers["Controllers"]
        Services["Services (Business Logic)"]
        Worker["evaluationWorker.js"]
        Pool["containerPool.js (Per-Language FIFO Queues)"]
        ExecSvc["DockerExecutionService.js"]
        SockSrv["socket.js (Rooms: user, attempt, admin, faculty)"]
    end

    subgraph Data["Persistence & Sandboxes"]
        Mongo[("MongoDB (12 Collections)")]
        Uploads["Local Disk: backend/uploads/profiles"]
        subgraph Docker["Warm Docker Container Pool (--network none)"]
            C1["codeassess-java-1"]
            C2["codeassess-python-1"]
            C3["codeassess-js-1"]
            C4["codeassess-c-1"]
            C5["codeassess-cpp-1"]
            C6["codeassess-sql-1"]
        end
    end

    Browser --> Axios --> Server
    Browser --> Monaco
    Browser <--> SockClient <--> SockSrv
    Server --> Routes --> Controllers --> Services --> Mongo
    Services --> Uploads
    Services -->|"addSubmissionJob()"| Pool
    Services -->|"runCustomCodeInPool()"| Pool
    Pool --> Worker --> ExecSvc --> Docker
    Worker -->|"Updates Results"| Mongo
    Worker -->|"Emits status & scores"| SockSrv
```

---

## 2. How Code Submission Works (End-to-End Lifecycle)

This is the **single most important flow** in the entire repository.

```mermaid
sequenceDiagram
    actor Student
    participant UI as CodingExamPage.jsx
    participant API as Backend API
    participant DB as MongoDB
    participant Pool as containerPool.js
    participant Worker as evaluationWorker.js
    participant Docker as Docker Sandbox Container
    participant Socket as Socket.IO

    Student->>UI: Clicks "Submit Exam" (or "Run Code")
    UI->>API: POST /api/exams/:id/submit (code per question)
    API->>DB: Create Submission + ExecutionJob (status: QUEUED)
    API->>Pool: addSubmissionJob({ submissionId, language, sourceCode, ... })
    API-->>UI: 200 OK (Exam submitted, evaluating...)
    UI->>Socket: join-attempt(attemptId)

    Pool->>Worker: Picks idle container & calls processSubmissionJob(job)
    Worker->>DB: Update Submission & ExecutionJob -> RUNNING
    Worker->>Socket: emit("submission:status", { status: "RUNNING" })
    Worker->>DB: Load Question + TestCases (sorted by order)
    Worker->>Docker: docker exec: write source -> compile -> run each test case
    Docker-->>Worker: stdout, stderr, exit code, elapsed time
    Worker->>Worker: Compare output (comparator.js) & calculate scaled score
    Worker->>DB: Upsert SubmissionResult, mark Submission COMPLETED
    Worker->>Socket: emit("submission:status", { status: "COMPLETED", result })

    Worker->>Worker: checkAndFinalizeExamAttempt(attemptId)
    alt All submissions finished
        Worker->>DB: Compute totalScore, percentage, PASS/FAIL, status=EVALUATED
        Worker->>Socket: emit("attempt:completed") to attempt, user, and admin-room
        Socket-->>UI: Updates result page in real time!
    end
```

### Difference Between "Run Code" vs "Submit Exam"
| Aspect | Run Code (Custom / Sample Input) | Submit Exam (Graded Evaluation) |
|---|---|---|
| **Pool Function** | `runCustomCodeInPool(data)` | `addSubmissionJob(data)` |
| **Returns** | Waits and returns stdout/stderr directly in HTTP response (35s timeout) | Queues asynchronously; returns immediately, updates via **Socket.IO** |
| **Saved in DB?** | No `SubmissionResult` created for grading | Yes — creates `Submission`, `ExecutionJob`, `SubmissionResult`, updates `ExamAttempt` |
| **Max Time Limit** | Clamped `1s – 10s` | Clamped `1s – 15s` |
| **Output Preview Cap** | `50,000` chars | `10,000` chars per test case |

---

## 3. Repository Directory Map

```text
CDT-Production/
├── docker/                     # 6 language sandbox Dockerfiles
│   ├── c/Dockerfile            # gcc:13-bookworm
│   ├── cpp/Dockerfile          # gcc:13-bookworm
│   ├── java/Dockerfile         # eclipse-temurin:17-jdk-jammy
│   ├── javascript/Dockerfile   # node:20-slim
│   ├── python/Dockerfile       # python:3.12-slim
│   └── sql/Dockerfile          # debian:bookworm-slim + sqlite3
│
├── backend/                    # Node.js + Express + MongoDB + Docker Engine
│   ├── .env                    # Secret environment config (NEVER commit!)
│   ├── package.json            # Dependencies & scripts
│   ├── uploads/profiles/       # Uploaded user profile avatars
│   ├── tests/                  # 5 Jest test suites
│   └── src/
│       ├── server.js           # Application entry point & boot sequence
│       ├── socket.js           # Socket.IO server & room helpers
│       ├── config/             # env config loader + MongoDB connection
│       ├── execution/          # Warm container pool + Docker runner
│       ├── workers/            # Async submission evaluation worker
│       ├── queues/             # Thin re-export wrapper over containerPool
│       ├── middleware/         # JWT auth, RBAC, rate limits, multer, errors, Zod
│       ├── models/             # 12 Mongoose schemas
│       ├── routes/             # 7 Express route modules
│       ├── controllers/        # 10 HTTP controller modules
│       ├── services/           # 9 business-logic services (+ Excel/DOCX)
│       ├── validators/         # Zod request schemas
│       ├── utils/              # ApiError, comparator, logger, starterCode
│       └── scripts/            # Seeding & migration scripts
│
├── frontend/                   # React 18 + Vite + Tailwind SPA
│   ├── index.html              # HTML shell
│   ├── package.json            # Frontend dependencies
│   ├── vite.config.js          # Vite dev server & build config
│   ├── tailwind.config.js      # Tailwind theme configuration
│   ├── postcss.config.js       # PostCSS plugins
│   └── src/
│       ├── main.jsx            # React DOM root mount
│       ├── App.jsx             # All routes & role-based guards
│       ├── index.css           # Global styles, theme variables, animations
│       ├── api/axios.js        # Axios instance + JWT + silent refresh queue
│       ├── context/            # Auth, Theme, Socket, Modal contexts
│       ├── layouts/            # AdminLayout, UserLayout, ExamLayout
│       ├── components/         # ErrorBoundary
│       ├── utils/              # imageUrl helper, resultPdfGenerator
│       ├── assets/             # logo.jpeg, login-bg.jpg
│       └── pages/              # Student pages + pages/admin/ (14 Admin pages)
│
└── DOCUMENTATION/              # This documentation folder
```

---

## 4. Complete Feature List & How to Use Each Feature

### A. Authentication & Account Management
- **Login**: Single login page supports email, studentId, facultyId, or adminId + password.
- **Role-Based Redirect**: Automatically routes `ADMIN` / `FACULTY` to `/admin/dashboard` and `STUDENT` to `/dashboard`.
- **Silent Token Refresh**: Access token expires in `1h`; Axios automatically uses the `7d` refresh token (`POST /api/auth/refresh`) so users stay logged in seamlessly.
- **Logout**: Revokes refresh token in DB, clears localStorage, leaves Socket.IO rooms.
- **Profile & Avatar**: Upload profile image (`backend/uploads/profiles/`), edit allowed profile details, change password.

### B. Student Features
1. **Student Dashboard (`/dashboard`)**: Overview of assigned exams, completed attempts, average score, recent results, and practice shortcuts.
2. **Available Exams (`/exams`)**: Shows live/scheduled exams assigned to the student's batch/organization with start status.
3. **Practice Exams (`/practice`)**: Auto-seeded self-paced practice exams covering multiple languages (Java, Python, JS, C, C++, SQL).
4. **Exam Instructions (`/exams/:examId/instructions`)**: Displays duration, total marks, passing marks, rules, proctoring warnings, and "Start Exam" button.
5. **Interactive Exam Workspace (`/exams/:examId/take`)**:
   - Full-screen distraction-free layout (`ExamLayout`).
   - **Coding Questions**: Monaco Editor with language selector, starter code templates, custom stdin "Run Code", sample test cases, hidden test cases on submit, auto-save drafts.
   - **MCQ Questions**: Option selection with instant navigation palette.
   - **Proctoring / Integrity Controls**: Fullscreen enforcement, tab-switch/blur warnings, copy/paste restrictions (if enabled on the exam), auto-termination after exceeding violation threshold.
   - **Countdown Timer**: Auto-submits when timer hits zero.
6. **Results & Scorecards (`/results`, `/results/:attemptId`)**:
   - Live grading status via Socket.IO while Docker evaluates submissions.
   - Question-by-question breakdown, test case results (hidden inputs/outputs protected), compilation/runtime errors.
   - **Download PDF Report**: Client-side PDF generated with `jsPDF` + `jspdf-autotable`.
7. **Settings (`/settings`) & Student Guide / FAQ (`/guide`)**: Theme toggle (Dark/Light), editor preferences, platform help guide.

### C. Admin & Faculty Features
1. **Admin Dashboard (`/admin/dashboard`)**: KPIs, charts (`recharts`), live counts, quick actions, real-time `admin:result_updated` updates.
2. **Organizations Management (`/admin/organizations`)**: Create/edit/delete institutions/organizations.
3. **Batches Management (`/admin/batches`)**: Group students into batches under organizations, assign faculty and exams.
4. **Faculty Management (`/admin/faculty`)**: Create, edit, assign batches/permissions to faculty accounts.
5. **Users / Students Management (`/admin/users`)**: Create/edit/delete students, reset passwords, **bulk import students via Excel (`.xlsx`)**, export credentials, manage active status.
6. **Technologies / Languages (`/admin/technologies`)**: Manage enabled programming languages and settings.
7. **Coding Question Bank (`/admin/questions`, `/admin/questions/new`, `/admin/questions/:id/edit`)**:
   - Create coding questions with title, description, difficulty, marks, time/memory limits, comparison mode (`EXACT`, `TRIMMED`, `IGNORE_WHITESPACE`, etc.), language-specific starter code, and ordered **sample & hidden test cases**.
   - **Bulk Import / Export Excel** for questions & test cases (`questionExcelService.js`).
8. **MCQ Question Bank (`/admin/mcq-questions`, `/admin/mcq-questions/new`, `/admin/mcq-questions/:id/edit`)**: Create/manage multiple-choice questions with options, correct answer, marks, and Excel support.
9. **Exam Management & Wizard (`/admin/exams`, `/admin/exams/new`, `/admin/exams/:id/edit`)**:
   - Multi-step wizard to configure exam details, duration, scheduling, target organizations/batches, passing marks, proctoring settings, allowed languages, and question selection with per-question custom marks.
10. **Results & Analytics (`/admin/results`, `/admin/results/:attemptId`)**:
    - Filter results by exam, batch, organization, status (`PASS`, `FAIL`, `TERMINATED`).
    - View student source code and per-test-case logs.
    - **Export DOCX Reports** (`docxExportService.js`) and Excel sheets.

---

## 5. How to Run This Project Locally (Step-by-Step for Freshers)

### Prerequisites
1. **Node.js** (v18+ recommended, v20+ ideal)
2. **MongoDB** (local service running on `mongodb://localhost:27017` OR a MongoDB Atlas URI)
3. **Docker Desktop** (required only for executing submitted code; the API still boots without Docker!)

### Step 1: Build the 6 Docker Sandbox Images
Run these from the project root (`CDT-Production/`):
```bash
docker build -t codeassess-java docker/java
docker build -t codeassess-python docker/python
docker build -t codeassess-js docker/javascript
docker build -t codeassess-c docker/c
docker build -t codeassess-cpp docker/cpp
docker build -t codeassess-sql docker/sql
```
> **Tip:** If you only want to test Python right now, building just `codeassess-python` is enough — missing images only log a warning and do not crash the backend.

### Step 2: Configure Environment (`backend/.env`)
Create or verify `backend/.env` with these variable **names** (never commit real secrets):
- `NODE_ENV=development`
- `PORT=5000`
- `CLIENT_URL=http://localhost:5173`
- `MONGO_URI=mongodb://localhost:27017/coding_assessment`
- `JWT_SECRET=<your-long-random-secret>`
- `JWT_EXPIRES_IN=1h`
- `JWT_REFRESH_SECRET=<your-other-long-random-secret>`
- `JWT_REFRESH_EXPIRES_IN=7d`
- Optional execution tuning: `JAVA_CONTAINERS`, `PYTHON_CONTAINERS`, `JS_CONTAINERS`, `C_CONTAINERS`, `CPP_CONTAINERS`, `SQL_CONTAINERS`, `JOBS_PER_CONTAINER`, `CONTAINER_MEMORY`, `CONTAINER_CPUS`, `COMPILE_TIMEOUT_SEC`, `DOCKER_PIDS_LIMIT`
- Optional SMTP settings: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `FROM_EMAIL`

### Step 3: Start the Backend
```bash
cd backend
npm install
npm run dev
```
You should see:
- `MongoDB Connected: ...`
- `[Pool] X/6 sandbox containers running, 4 parallel jobs each`
- `CodeAssess API Server running on port 5000`

### Step 4: Start the Frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser!

### Step 5: Run Backend Tests
```bash
cd backend
npm test
```

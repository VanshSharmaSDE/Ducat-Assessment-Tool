# 10 — Importance Matrix, Debugging Guide & Fresher FAQ

This final guide answers **"What is critical vs optional?"**, **"What breaks if I delete X?"**, and **"How do I debug common issues?"**.

---

## 1. Master Importance Matrix

### `[CRITICAL]` — Never Delete (App Crashes, Won't Grade, or Security Fails)
- `backend/src/server.js` — Boots Express, MongoDB, Socket.IO, Container Pool, Worker.
- `backend/src/config/index.js` & `db.js` — Env config & MongoDB connection + sparse index guard.
- `backend/src/middleware/auth.js` & `errorHandler.js` — JWT verification, single-device session guard, RBAC, error formatting.
- `backend/src/execution/containerPool.js` & `DockerExecutionService.js` — Secure sandboxed compilation/execution engine.
- `backend/src/workers/evaluationWorker.js` — Evaluates queued submissions & finalizes exam attempts.
- `backend/src/utils/comparator.js` — Judges student stdout vs expected output.
- `backend/src/models/User.js`, `Exam.js`, `ExamAttempt.js`, `Question.js`, `TestCase.js`, `Submission.js`, `SubmissionResult.js`.
- `backend/src/routes/index.js`, `authRoutes.js`, `examRoutes.js`, `adminRoutes.js`.
- `backend/src/services/authService.js`, `examService.js`, `adminService.js`.
- `docker/*/Dockerfile` — Sandbox images for each enabled language.
- `frontend/index.html`, `vite.config.js`, `src/main.jsx`, `src/App.jsx`, `src/api/axios.js`, `src/context/AuthContext.jsx`, `src/layouts/ExamLayout.jsx`, `src/pages/CodingExamPage.jsx`.

### `[IMPORTANT]` — Core Features Break Without These
- `backend/src/socket.js` & `frontend/src/context/SocketContext.jsx` — Live grading status & real-time admin updates.
- `backend/src/middleware/rateLimiter.js`, `validate.js`, `upload.js` — Rate limits, Zod validation, avatar uploads.
- `backend/src/models/Batch.js`, `Organization.js`, `Technology.js`, `RefreshToken.js`, `ExecutionJob.js`.
- `backend/src/services/questionService.js`, `testCaseService.js`, `resultService.js`, `userService.js`.
- `backend/src/utils/ApiError.js`, `starterCode.js`.
- `frontend/src/context/ThemeContext.jsx`, `ModalContext.jsx`, `components/ErrorBoundary.jsx`, `utils/imageUrl.js`.
- All student & admin portal pages (`UserDashboard`, `AdminDashboardPage`, `AdminExamWizardPage`, `AdminUsersPage`, etc.).

### `[SUPPORTING / OPTIONAL]` — Safe to Modify or Skip While Learning First
- `backend/src/queues/queueManager.js` — 3-line legacy re-export pointing to `containerPool.js`.
- `backend/src/utils/logger.js` — In-memory 1,000-line ring buffer (console logging still works without buffer).
- `backend/src/services/questionExcelService.js` — Bulk Excel import/export for questions.
- `backend/src/services/docxExportService.js` — Word (`.docx`) submission report generator.
- `backend/src/scripts/*` — Practice seeding & one-off migration scripts.
- `frontend/src/utils/resultPdfGenerator.js` — Client-side PDF scorecard download.
- `frontend/src/pages/StudentGuideFaqPage.jsx` — Static help/FAQ page.

---

## 2. "What Breaks If Deleted?" Quick Reference

| If you remove... | Exact Consequence |
|---|---|
| `--network none` in `containerPool.js` | **SEVERE SECURITY BUG:** Student code can access internet, local network, or MongoDB! |
| `pkill -9 -f '<dir>'` in `DockerExecutionService.js` | Infinite loops survive timeouts inside the container until Docker RAM/PID limits crash it. |
| `sparse: true` indexes on `User.js` (or self-healing in `db.js`) | Creating a second student without an email (or second admin without a `studentId`) throws MongoDB duplicate key error `E11000`. |
| `isTerminated` check in `evaluationWorker.js` | A late-finishing Docker evaluation could overwrite a `TERMINATED` cheating verdict back to `EVALUATED`/`PASS`! |
| `localStorage.removeItem('exam_progress_...')` in `CodingExamPage.jsx` | If a student is granted a retake, their old code draft reappears automatically. |
| Proxy config in `frontend/vite.config.js` | Local development breaks on every `/api`, `/uploads`, and `/socket.io` request. |
| `AuthProvider` wrapping `ThemeProvider`/`SocketProvider` in `main.jsx` | White screen crash (`useAuth must be used within an AuthProvider`). |

---

## 3. Fresher Debugging Checklist

1. **Backend says `Docker is not running - submissions will stay queued`:**
   - Start Docker Desktop, then build the images (`docker build -t codeassess-python docker/python`, etc.).
   - Check live containers with `docker ps --filter label=codeassess.pool=1`.
2. **Code returns `SYSTEM_ERROR: Sandbox unavailable`:**
   - Check that the image exists (`docker images | grep codeassess`). Restart backend so `startContainerPool()` recreates warm containers.
3. **Frontend gets kicked back to `/login?reason=concurrent_session`:**
   - Working as intended! Someone logged into the same account in another browser/incognito window, rotating `user.currentSessionId`.
4. **Java code fails with `class X is public, should be declared in a file named X.java`:**
   - Check `detectClassName()` in `DockerExecutionService.js` — normally handles this automatically.
5. **Images (profile avatars) not loading:**
   - Confirm `backend/uploads/profiles/` exists and `vite.config.js` proxies `/uploads`.
6. **Student's password appears in `User.toJSON()` (`plainPassword`):**
   - Known design note: `User.js` stores `plainPassword` for admin credential export convenience and does not strip it in `toJSON()`. Keep this in mind for production hardening!
7. **Notice role naming:**
   - In the database and route guards, a **Student's role is `'USER'`** (not `'STUDENT'`). Faculty is `'FACULTY'`, Admin is `'ADMIN'`.

---

## 4. Recommended Learning Path for Your First Week

- **Day 1:** Read `00_README_START_HERE.md` + `01_PROJECT_ARCHITECTURE_AND_FEATURES.md`, then run backend + frontend locally.
- **Day 2:** Trace one login request: `LoginPage.jsx` → `AuthContext.jsx` → `axios.js` → `authRoutes.js` → `authController.js` → `authService.js` → `User.js` → `middleware/auth.js`.
- **Day 3:** Trace one "Run Code" click: `CodingExamPage.jsx` → `examRoutes.js` → `examService.js` → `containerPool.js` → `DockerExecutionService.js`.
- **Day 4:** Trace one "Submit Exam" click: add `evaluationWorker.js` → `comparator.js` → `SubmissionResult.js` → `socket.js` → `ResultDetailPage.jsx`.
- **Day 5:** Explore Admin CRUD (`AdminUsersPage.jsx`, `AdminExamWizardPage.jsx`, `adminRoutes.js`, `adminService.js`) and run `npm test` in `backend/`.

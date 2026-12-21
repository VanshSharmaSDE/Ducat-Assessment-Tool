# Category 09 — Frontend Pages Deep Dive (Student & Admin)

---

## 1. Student Pages (`frontend/src/pages/`)

### `CodingExamPage.jsx` (2,069 lines) — `[CRITICAL]`
Key actual code mechanics:
- **Draft Auto-Save & Recovery (`localStorage`):**
  ```js
  localStorage.setItem(storedKey, JSON.stringify(answers)); // exam_progress_${id}_${attemptId}
  localStorage.setItem(visitedKey, JSON.stringify(Array.from(visitedQuestions)));
  localStorage.setItem(lastQKey, String(currentQIndex));
  localStorage.setItem("cdt_editor_theme", next);
  ```
- **Proctoring Listeners (Lines 490–628):**
  ```js
  window.addEventListener("contextmenu", handleContextMenu);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  document.addEventListener("fullscreenchange", handleFullscreenChange);
  window.addEventListener("beforeunload", handleBeforeUnload);
  // Each violation calls:
  await api.post(`/exams/${id}/event`, { type, details });
  // Live warnings/termination from server:
  socket.on("proctoring:warning", handleSocketViolation);
  ```
- **Run Code & Submit Exam:**
  ```js
  // Custom Run Code (Line 848)
  const res = await api.post(`/exams/${id}/run-code`, { questionId, language, sourceCode, customInput });

  // Final Submit + Draft Cleanup (Lines 794–802)
  const res = await api.post(`/exams/${id}/submit`, { attemptId, answers });
  localStorage.removeItem(`exam_progress_${id}_${attemptRef.current._id}`);
  localStorage.removeItem(`exam_visited_${id}_${attemptRef.current._id}`);
  localStorage.removeItem(`exam_current_q_${id}_${attemptRef.current._id}`);
  ```

### All Other Student Pages
| File | Lines | Route | Primary APIs & Role |
|---|---|---|---|
| `LoginPage.jsx` | 286 | `/login` | Multi-ID login (`useAuth().login()`), shows `?reason=` banners |
| `UserDashboard.jsx` | 425 | `/dashboard` | `GET /exams`, `GET /results`, `GET /users/profile` |
| `AvailableExamsPage.jsx` | 252 | `/exams` | `GET /exams` (live/upcoming/expired cards) |
| `PracticeExamsPage.jsx` | 249 | `/practice` | `GET /exams/practice` |
| `ExamInstructionPage.jsx` | 442 | `/exams/:id/instructions` | Rules + `POST /exams/:id/start` |
| `UserResultsPage.jsx` | 166 | `/results` | `GET /results` |
| `ResultDetailPage.jsx` | 582 | `/results/:id` | Question breakdown, Socket live updates, PDF download (`generateResultPdf`) |
| `ProfilePage.jsx` | 960 | `/profile` | `PUT /users/profile`, `POST/DELETE /users/profile/picture`, `PUT /users/change-password` |
| `SettingsPage.jsx` | 263 | `/settings` | Theme toggle + Admin/Faculty laptop-only toggle (`PUT /users/student-restrictions`) |
| `StudentGuideFaqPage.jsx` | 523 | `/faq` | Static student help center & FAQ |

---

## 2. Admin & Faculty Pages (`frontend/src/pages/admin/`)

| File | Lines | Route | Primary APIs & Role |
|---|---|---|---|
| `AdminDashboardPage.jsx` | 662 | `/admin` | `GET /admin/analytics` + `recharts` KPIs/charts |
| `AdminOrganizationsPage.jsx` | 1,056 | `/admin/organizations` | Org CRUD, bulk delete, faculty assignment |
| `AdminTechnologiesPage.jsx` | 702 | `/admin/technologies` | Technology CRUD scoped by organization |
| `AdminBatchesPage.jsx` | 1,200 | `/admin/batches` | Batch CRUD, student & faculty assignment |
| `AdminFacultyPage.jsx` | 1,254 | `/admin/faculty` | **Admin-only.** Faculty CRUD + Excel import/template |
| `AdminUsersPage.jsx` | **2,279** | `/admin/users` | Student CRUD, Excel import, Share Token cross-org import, bulk delete |
| `AdminExamsPage.jsx` | 422 | `/admin/exams` | Exam list, duplicate, delete, bulk delete |
| `AdminExamWizardPage.jsx` | 1,233 | `/admin/exams/new` & `/:id/edit` | Multi-step exam creator/editor (schedule, targeting, proctoring, question marks) |
| `AdminQuestionsPage.jsx` | 657 | `/admin/questions` | Coding Question Bank + Excel import/template |
| `AdminQuestionEditorPage.jsx` | 941 | `/admin/questions/new` & `/:id/edit` | Coding question editor + starter code + ordered test cases |
| `AdminMcqQuestionsPage.jsx` | 618 | `/admin/mcq-questions` | MCQ Question Bank + Excel import/template |
| `AdminMcqQuestionEditorPage.jsx` | 450 | `/admin/mcq-questions/new` & `/:id/edit` | MCQ question editor (options + correct answer) |
| `AdminResultsPage.jsx` | 853 | `/admin/results` | Filterable results, retake/terminate controls, Excel/DOCX exports |
| `AdminResultDetailPage.jsx` | 530 | `/admin/results/:id` | Full code, **hidden test cases**, proctoring event log |

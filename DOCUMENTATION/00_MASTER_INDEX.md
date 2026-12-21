# CDT-Production — Master Category-Wise Code Documentation Index

Everything in `DOCUMENTATION/` is now organized **category-wise** with **actual code snippets, line-by-line explanations, "What if not there?" notes, and `[CRITICAL]` / `[IMPORTANT]` / `[SUPPORTING]` tags**.

---

## Category Folders

| Category | File(s) | What's Covered |
|---|---|---|
| **01. Docker Sandboxes** | [dockerfiles_line_by_line.md](./01_DOCKER_SANDBOXES/dockerfiles_line_by_line.md) | All 6 `Dockerfile`s (`java`, `python`, `js`, `c`, `cpp`, `sql`) line by line |
| **02. Backend Config & Server** | [server_and_socket.md](./02_BACKEND_CONFIG_AND_SERVER/server_and_socket.md), [config_and_db.md](./02_BACKEND_CONFIG_AND_SERVER/config_and_db.md) | `server.js`, `socket.js`, `config/index.js`, `config/db.js` |
| **03. Execution Engine** | [containerPool.md](./03_BACKEND_EXECUTION_ENGINE/containerPool.md), [evaluationWorker_and_executor.md](./03_BACKEND_EXECUTION_ENGINE/evaluationWorker_and_executor.md) | `containerPool.js`, `queueManager.js`, `DockerExecutionService.js`, `evaluationWorker.js` |
| **04. Middleware, Utils & Validators** | [middleware_utils_validators.md](./04_BACKEND_MIDDLEWARE_UTILS_VALIDATORS/middleware_utils_validators.md) | All 5 middleware, 4 utils, and Zod schemas |
| **05. Database Models** | [all_12_models.md](./05_BACKEND_DATABASE_MODELS/all_12_models.md) | All 12 Mongoose schemas with code blocks & index notes |
| **06. Routes & Services** | [routes_code.md](./06_BACKEND_ROUTES_CONTROLLERS_SERVICES/routes_code.md), [auth_and_exam_services_code.md](./06_BACKEND_ROUTES_CONTROLLERS_SERVICES/auth_and_exam_services_code.md) | All 7 route files + `authService.js`, `examService.js`, and all remaining services |
| **07. Scripts & Tests** | [scripts_and_tests.md](./07_BACKEND_SCRIPTS_AND_TESTS/scripts_and_tests.md) | All 5 seed/migration scripts & 5 Jest test files |
| **08. Frontend Core & Contexts** | [core_and_contexts_code.md](./08_FRONTEND_CORE_AND_CONFIG/core_and_contexts_code.md) | `vite.config.js`, `main.jsx`, `App.jsx`, `axios.js`, 4 Contexts, Layouts, `ErrorBoundary`, utils |
| **09. Frontend Pages** | [student_and_admin_pages.md](./09_FRONTEND_PAGES/student_and_admin_pages.md) | All 11 Student pages (with `CodingExamPage.jsx` code mechanics) + all 14 Admin pages |

---

## High-Level Reference Docs (`00_OVERVIEW/`)
- [00_README_START_HERE.md](./00_OVERVIEW/00_README_START_HERE.md) — Overview, tech stack, glossary
- [01_PROJECT_ARCHITECTURE_AND_FEATURES.md](./00_OVERVIEW/01_PROJECT_ARCHITECTURE_AND_FEATURES.md) — Mermaid diagrams, features, setup guide
- [10_IMPORTANCE_MATRIX_AND_INTERVIEW_GUIDE.md](./00_OVERVIEW/10_IMPORTANCE_MATRIX_AND_INTERVIEW_GUIDE.md) — Critical vs Optional matrix, "What breaks if deleted?", debugging checklist

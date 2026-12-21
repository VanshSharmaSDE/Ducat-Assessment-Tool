# Category 07 — Backend Scripts & Automated Tests

## 1. Seed & Migration Scripts (`backend/src/scripts/`)

| Script | Lines | Run Command | What It Does |
|---|---|---|---|
| `seedPracticeExams.js` | 183 | `npm run seed:practice` (also auto-runs at boot!) | Finds an `ADMIN` user, ensures practice questions exist via `ensurePracticeQuestionsExist()`, and creates practice exams (`isPractice: true`). |
| `seedPracticeQuestions.js` | 998 | `npm run seed:practice-questions` | Holds `PRACTICE_QUESTIONS` library (starter code + sample/hidden test cases across Java, Python, JS, C, C++, SQL). |
| `enableAllLanguages.js` | 49 | `node src/scripts/enableAllLanguages.js` | One-off migration adding all 6 supported languages to older questions. |
| `updateStarterCode.js` | 44 | `node src/scripts/updateStarterCode.js` | One-off migration filling missing `starterCode` templates on existing questions. |
| `updateStudentProfiles.js` | 21 | `node src/scripts/updateStudentProfiles.js` | One-off script adding sample `rollNumber`, `batch`, `gender`, `age` to demo students. |

## 2. Jest Test Suite (`backend/tests/`)

Run with:
```bash
cd backend
npm test
```
Uses `"test": "node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --detectOpenHandles"`.

| Test File | Lines | What It Verifies |
|---|---|---|
| `auth.test.js` | 62 | `AuthService.generateAccessToken()` signs valid JWT with `userId` and `role`. |
| `dockerExecution.test.js` | 42 | `SUPPORTED_LANGUAGES` equals `['java', 'python', 'javascript', 'c', 'cpp', 'sql']` and Java `detectClassName()` works. |
| `examLogic.test.js` | 58 | Deadline math (`startedAt + durationMinutes`) and proctoring/attempt rules. |
| `excelOperations.test.js` | 69 | Generating an `xlsx` workbook and parsing student rows back accurately. |
| `outputComparator.test.js` | 42 | `normalizeLineEndings` (`\r\n`/`\r` → `\n`) and `TRIMMED` / `EXACT` / `WHITESPACE_INSENSITIVE` modes. |

# Category 06 — Auth & Exam Service Flows (Code-by-Code)

---

## 1. `backend/src/services/authService.js` (253 lines) — `[CRITICAL]`

### A. Access Token Signing (`generateAccessToken`, Lines 10–25)
```js
static generateAccessToken(user, sessionId = null) {
  return jwt.sign(
    {
      userId: user._id,
      email: user.email || '',
      studentId: user.studentId || user.rollNumber || '',
      facultyId: user.facultyId || '',
      adminId: user.adminId || '',
      role: user.role,
      name: user.name,
      sessionId: sessionId || user.currentSessionId || null,
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}
```
- Packs `sessionId` inside the JWT so `middleware/auth.js` can compare it against `user.currentSessionId` in MongoDB on every request.

### B. Multi-Identifier Login Lookup (Lines 51–67)
```js
const escaped = rawId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const searchConditions = [
  { email: lowerId },
  { studentId: { $regex: new RegExp(`^${escaped}$`, 'i') } },
  { facultyId: { $regex: new RegExp(`^${escaped}$`, 'i') } },
  { adminId: { $regex: new RegExp(`^${escaped}$`, 'i') } },
  { rollNumber: { $regex: new RegExp(`^${escaped}$`, 'i') } },
];
if (lowerId === 'admin') {
  searchConditions.push({ role: 'ADMIN' });
}
const user = await User.findOne({ $or: searchConditions });
```
- Escapes regex metacharacters (`escaped`) to prevent **ReDoS / regex injection** while allowing case-insensitive login by any ID!

### C. Laptop-Only Screen Restriction (Lines 91–149)
```js
const isSmallScreen = screenWidth > 0 && screenWidth < 1024;
const isSmallWindow = windowWidth > 0 && windowWidth < 1024;
if (isMobileDevice || isSmallScreen || isSmallWindow) {
  const error = new Error('Login restricted: Laptop / Desktop screen required...');
  error.statusCode = 403;
  error.errorCode = 'LAPTOP_ONLY_RESTRICTION';
  throw error;
}
```
- Checks both the student's **mentor** (`createdBy` / `assignedFaculties`) AND **organization admin** for `restrictStudentLaptopOnly: true`.

### D. Single-Device Session Lock (Lines 151–175)
```js
// Students are BLOCKED if another session is still active within 2-hour window
if (user.role === 'USER' && user.currentSessionId && user.sessionExpiresAt && user.sessionExpiresAt > new Date()) {
  const error = new Error('This student account is already active on another device...');
  error.statusCode = 403;
  error.errorCode = 'CONCURRENT_LOGIN_BLOCKED';
  throw error;
}
// Broadcast termination to any existing sockets on other devices
io.to(`user:${user._id}`).emit('session:terminated', { ... });

const sessionId = uuidv4();
user.currentSessionId = sessionId;
user.sessionExpiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours
await user.save();
```
- **What if removed?** Two students could log into the same account simultaneously during an exam and collaborate!

---

## 2. `backend/src/services/examService.js` (1,079 lines) — `[CRITICAL]`

### A. Proctoring Violation & Auto-Termination (`recordExamEvent`, Lines 640–715)
```js
attempt.events.push({ type, details: details || '', timestamp: new Date() });
attempt.violationCount = (attempt.violationCount || 0) + 1;

const exam = await Exam.findById(attempt.examId);
const maxViolations = exam?.maxViolations || 5;

if (attempt.violationCount >= maxViolations) {
  attempt.status = 'TERMINATED';
  attempt.resultStatus = 'TERMINATED';
  attempt.terminationReason = `Exceeded maximum permitted proctoring violations (${attempt.violationCount}/${maxViolations})...`;
  attempt.submittedAt = attempt.submittedAt || new Date();
  terminated = true;
}
await attempt.save();

emitToAdmin('proctoring:violation', { attemptId: attempt._id, violationCount: attempt.violationCount, maxViolations, terminated, ... });
emitToAttempt(attempt._id, 'proctoring:warning', { violationCount: attempt.violationCount, maxViolations, terminated, ... });
```
- Real-time dual broadcast: **Admins** see the violation live, and the **Student's exam tab** receives the warning or instant termination lock!

### B. Submission Pipeline (`submitExam`, Lines 717–860+)
```js
// 120-second grace period for high-concurrency network latency
const graceMs = 120000;
const now = new Date();
if (now.getTime() > new Date(attempt.endTime).getTime() + graceMs && (!answers || answers.length === 0)) {
  attempt.status = 'EXPIRED';
  ...
}
attempt.status = 'EVALUATING';
attempt.submittedAt = now;
await attempt.save();

// MCQ: Graded synchronously right here!
if (qType === 'MCQ') {
  const isCorrect = selectedOption !== null && Number(selectedOption) === Number(question.correctAnswer);
  const earnedScore = isCorrect ? assignedMarks : 0;
  await SubmissionResult.findOneAndUpdate({ submissionId: submission._id }, { ..., score: earnedScore, status: isCorrect ? 'PASSED' : 'WRONG_ANSWER' }, { upsert: true });
}
// CODING: Created as QUEUED, pushed to containerPool via addSubmissionJob()
```
- **Why grade MCQs synchronously?** Comparing two integers (`selectedOption === correctAnswer`) takes microseconds — no reason to waste a Docker container slot!

---

## 3. All Other Services (Quick Code Reference)

- **`userService.js` (176 lines):** `getProfile`, `updateProfile`, `updateStudentRestrictions`, `updateTheme`, `updateProfilePicture`, `deleteProfilePicture` (also unlinks old image file from disk).
- **`adminService.js` (1,015 lines):** `getDashboardAnalytics`, `getUsers`, `toggleUserStatus`, `deleteUser`, `bulkDeleteUsers`, `bulkDeleteFaculty`, `isStudentAccessibleByFaculty`, `getAllExams`, `createExam`, `updateExam`, `deleteExam`, `bulkDeleteExams`, `duplicateExam`, `reorderQuestions`, `deleteResult`, `allowRetake`, `terminateAttempt`, `bulkDeleteResults`.
- **`questionService.js` (259 lines):** Full CRUD + duplicate + bulk delete for both `CODING` and `MCQ`, syncing `TestCase` records.
- **`testCaseService.js` (73 lines):** `addTestCase`, `updateTestCase`, `deleteTestCase`, `getTestCasesByQuestion`.
- **`resultService.js` (520 lines):** `getUserResults`, `getResultDetails` (masks hidden test cases for non-admins!), `getAllResultsAdmin`.
- **`questionExcelService.js` (504 lines):** Uses `xlsx` to generate templates and bulk-import Coding & MCQ questions.
- **`docxExportService.js` (1,033 lines):** Uses `docx` to export formatted Word submission reports (`Asia/Kolkata` default timezone).

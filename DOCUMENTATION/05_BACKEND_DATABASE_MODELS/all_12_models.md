# Category 05 — All 12 Mongoose Database Models (Code-by-Code)

Every model lives in `backend/src/models/`. All use `{ timestamps: true }` to auto-manage `createdAt` & `updatedAt`.

---

## 1. `User.js` (202 lines) — `[CRITICAL]`

Key code blocks:
```js
role: { type: String, enum: ['USER', 'FACULTY', 'ADMIN'], default: 'USER', index: true },
passwordHash: { type: String, required: [true, 'Password is required'] },
plainPassword: { type: String, default: 'Student@123' }, // NOTE: Not stripped in toJSON()!
currentSessionId: { type: String, default: null },       // Single-device login lock
restrictStudentLaptopOnly: { type: Boolean, default: false },

// Sparse unique indexes: allow multiple missing/undefined values, reject duplicate real values
userSchema.index({ studentId: 1 }, { unique: true, sparse: true });
userSchema.index({ facultyId: 1 }, { unique: true, sparse: true });
userSchema.index({ adminId: 1 }, { unique: true, sparse: true });
userSchema.index({ email: 1 }, { unique: true, sparse: true });

userSchema.pre('save', function (next) {
  if (!this.email?.trim()) this.email = undefined;
  if (!this.studentId?.trim()) this.studentId = undefined;
  if (!this.facultyId?.trim()) this.facultyId = undefined;
  if (!this.adminId?.trim()) this.adminId = undefined;
  if (this.role === 'USER') {
    if (this.studentId && !this.rollNumber) this.rollNumber = this.studentId;
    else if (this.rollNumber && !this.studentId) this.studentId = this.rollNumber;
  }
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.verificationToken;
  return obj;
};
```
- **Why `undefined` instead of `''` in `pre('save')`?** MongoDB treats `''` as a real value in a sparse unique index — two users with `email: ''` would throw a duplicate-key error! Converting empty strings to `undefined` omits the field completely from the document.
- **Role Name Alert:** Students are **`'USER'`** (not `'STUDENT'`).
- **Security Note:** `plainPassword` is kept for admin credential export convenience and is **not** deleted in `toJSON()`. Avoid exposing it to non-admin endpoints or strip it in production hardening.

---

## 2. `RefreshToken.js` (32 lines) — `[IMPORTANT]`
```js
expiresAt: {
  type: Date,
  required: true,
  index: { expires: '7d' }, // MongoDB TTL index auto-deletes expired tokens!
},
revoked: { type: Boolean, default: false },
```

---

## 3. `Organization.js` (44 lines) — `[IMPORTANT]`
```js
name: { type: String, required: true, trim: true, unique: true, index: true },
code: { type: String, trim: true, default: '' },
createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
isActive: { type: Boolean, default: true },
```

---

## 4. `Technology.js` (41 lines) — `[IMPORTANT]`
```js
name: { type: String, required: true, trim: true },
organization: { type: String, required: true, trim: true, index: true },
technologySchema.index({ name: 1, organization: 1 }, { unique: true });
```
- Allows `"Python"` to exist separately inside two different organizations.

---

## 5. `Batch.js` (71 lines) — `[IMPORTANT]`
```js
batchSchema.index({ name: 1, technology: 1, organization: 1, createdBy: 1 }, { unique: true });

// Self-healing cleanup of legacy indexes
const dropLegacyIndex = async () => {
  try { await Batch.collection.dropIndex('name_1'); } catch (_) {}
  try { await Batch.collection.dropIndex('name_1_createdBy_1'); } catch (_) {}
};
dropLegacyIndex();
Batch.on('index', dropLegacyIndex);
```

---

## 6. `Question.js` (113 lines) — `[CRITICAL]`
Unified schema for both **`CODING`** and **`MCQ`**:
```js
type: { type: String, enum: ['CODING', 'MCQ'], default: 'CODING', index: true },
// MCQ fields
options: [{ text: { type: String, required: true } }],
correctAnswer: { type: Number, default: null }, // 0-indexed
// Coding fields
inputFormat: String, outputFormat: String, constraints: String,
examples: [{ input, output, explanation }],
allowCodeRun: { type: Boolean, default: null }, // null = inherit exam default
allowedLanguages: { type: [String], enum: SUPPORTED_LANGUAGES, default: SUPPORTED_LANGUAGES },
starterCode: { type: Map, of: String, default: () => new Map() },
timeLimit: { type: Number, default: 2, min: 0.5, max: 15 },
memoryLimit: { type: Number, default: 256, min: 32, max: 1024 },
comparisonMode: { type: String, enum: ['EXACT', 'TRIMMED', 'WHITESPACE_INSENSITIVE'], default: 'TRIMMED' },
```

---

## 7. `TestCase.js` (48 lines) — `[CRITICAL]`
```js
questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true, index: true },
input: { type: String, default: '' },
expectedOutput: { type: String, default: '' },
isHidden: { type: Boolean, default: true, index: true },
marks: { type: Number, required: true, default: 5, min: 0 },
timeLimit: { type: Number, default: null },   // optional per-test-case override
memoryLimit: { type: Number, default: null }, // optional per-test-case override
order: { type: Number, default: 0 },
```

---

## 8. `Exam.js` (146 lines) — `[CRITICAL]`
```js
const examQuestionSchema = new mongoose.Schema({
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
  marks: { type: Number, required: true, min: 1 },
  order: { type: Number, default: 0 },
  allowCodeRun: { type: Boolean, default: null },
}, { _id: false });

examSchema.methods.getComputedStatus = function () {
  if (!this.isPublished) return 'DRAFT';
  const now = new Date();
  if (now < this.startDate) return 'UPCOMING';
  if (now > this.endDate) return 'EXPIRED';
  return 'ACTIVE';
};
```
- **What if `getComputedStatus()` is not used?** Admins would have to manually flip exam status from `UPCOMING` → `ACTIVE` → `EXPIRED` using a cron job.

---

## 9. `ExamAttempt.js` (100 lines) — `[CRITICAL]`
```js
endTime: { type: Date, required: true }, // Server-calculated deadline (prevents clock tampering!)
status: { type: String, enum: ['IN_PROGRESS', 'SUBMITTED', 'EVALUATING', 'EVALUATED', 'EXPIRED', 'TERMINATED'], default: 'IN_PROGRESS' },
resultStatus: { type: String, enum: ['PENDING', 'PASS', 'FAIL', 'TERMINATED', 'ONGOING'], default: 'PENDING' },
violationCount: { type: Number, default: 0 },
events: [{ type: { type: String, enum: ['tab_switch', 'fullscreen_exit', 'page_refresh', 'exam_exit', 'blur', 'copy_paste'] }, timestamp: Date, details: String }],
examAttemptSchema.index({ userId: 1, examId: 1 });
```

---

## 10. `Submission.js` (67 lines), `SubmissionResult.js` (144 lines), `ExecutionJob.js` (47 lines)
- **`Submission`**: stores `{ attemptId, userId, examId, questionId, questionType, language, sourceCode, selectedOption, status }` with compound index `{ attemptId: 1, questionId: 1 }`.
- **`SubmissionResult`**: 1-to-1 with `Submission` (`unique: true` on `submissionId`). Stores `passedTests`, `totalTests`, `score`, `maxScore`, `status`, `compileOutput`, and `testResults[]`.
- **`ExecutionJob`**: tracks async Docker worker job lifecycle (`jobId` unique, `QUEUED` → `RUNNING` → `COMPLETED` / `FAILED`, `startedAt`, `completedAt`, `error`).

# Category 04 — Backend Middleware, Utils & Validators (Code-by-Code)

---

## 1. Middleware (`backend/src/middleware/`)

### A. `auth.js` (101 lines) — `[CRITICAL]`
```js
const authHeader = req.headers.authorization;
if (!authHeader || !authHeader.startsWith('Bearer ')) {
  return res.status(401).json({ success: false, message: 'Authentication token required', errorCode: 'UNAUTHORIZED' });
}

const token = authHeader.split(' ')[1];
let decoded;
try {
  decoded = jwt.verify(token, config.jwt.secret);
} catch (err) {
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ success: false, message: 'Access token expired', errorCode: 'TOKEN_EXPIRED' });
  }
  return res.status(401).json({ success: false, message: 'Invalid access token', errorCode: 'INVALID_TOKEN' });
}

// Always fetch fresh user from database to verify active status & current role
const user = await User.findById(decoded.userId);
if (!user) return res.status(401).json({ success: false, message: 'User no longer exists', errorCode: 'USER_NOT_FOUND' });
if (!user.isActive) return res.status(403).json({ success: false, message: 'User account has been deactivated', errorCode: 'ACCOUNT_DEACTIVATED' });

// Single device session invalidation
if (decoded.sessionId && user.currentSessionId && decoded.sessionId !== user.currentSessionId) {
  return res.status(401).json({
    success: false,
    message: 'Your account was logged in from another device. You have been logged out.',
    errorCode: 'SESSION_TERMINATED',
  });
}

req.user = user;
next();
```
- **Why fetch fresh `User` from DB instead of trusting the JWT payload alone?**
  1. If an Admin deactivates a student, they are blocked **immediately** (not 1 hour later when JWT expires).
  2. If a student logs in on a second laptop, `user.currentSessionId` rotates and the first laptop gets `SESSION_TERMINATED` immediately!
- **RBAC guards:**
  - `requireAdmin`: allows only `req.user.role === 'ADMIN'`.
  - `requireAdminOrFaculty`: allows `'ADMIN'` or `'FACULTY'`.
  - `requireUser`: ensures `req.user` exists.
- **What if removed?** Entire API becomes unprotected.

---

### B. `errorHandler.js` (30 lines) — `[CRITICAL]`
```js
export function notFoundHandler(req, res, next) {
  res.status(404).json({ success: false, message: `Resource not found: ${req.method} ${req.originalUrl}`, errorCode: 'NOT_FOUND' });
}

export function errorHandler(err, req, res, next) {
  logger.error(`Unhandled error on ${req.method} ${req.originalUrl}: ${err.message}`, err);
  const statusCode = err.statusCode || err.status || 500;
  const response = { success: false, message: err.message || 'An unexpected internal server error occurred', errorCode: err.errorCode || 'INTERNAL_SERVER_ERROR' };
  if (config.env === 'development') response.stack = err.stack;
  res.status(statusCode).json(response);
}
```
- Express recognizes an error-handling middleware **only when it has 4 parameters `(err, req, res, next)`**.
- Never leaks stack traces in production (`config.env === 'development'`).

---

### C. `rateLimiter.js` (31 lines) — `[IMPORTANT]`
```js
const isRateLimitDisabled = process.env.DISABLE_RATE_LIMIT === 'true' || process.env.NODE_ENV === 'test';
export const generalLimiter = isRateLimitDisabled ? (req, res, next) => next() : rateLimit({ windowMs: 15 * 60 * 1000, max: parseInt(process.env.GENERAL_RATE_LIMIT_MAX || '25000', 10), ... });
export const authLimiter = isRateLimitDisabled ? (req, res, next) => next() : rateLimit({ windowMs: 15 * 60 * 1000, max: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '1000', 10), ... });
```
- High default (`25,000`) because entire college computer labs often share **one public IP address** behind NAT!

---

### D. `upload.js` (44 lines) — `[IMPORTANT]`
```js
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const userId = req.user?._id ? String(req.user._id) : 'user';
    cb(null, `avatar_${userId}_${Date.now()}_${Math.round(Math.random() * 1e4)}${ext}`);
  },
});
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowedMimeTypes.includes(file.mimetype.toLowerCase())) cb(null, true);
  else cb(new Error('Invalid image format. Supported formats: JPG, PNG, WEBP.'), false);
};
export const uploadProfilePicture = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });
```
- Prevents filename collisions, blocks executable file uploads (`.exe`, `.js`, `.svg` XSS), caps size at **5 MB**.

---

### E. `validate.js` (23 lines) — `[IMPORTANT]`
```js
export function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((err) => ({ field: err.path.join('.'), message: err.message }));
      return res.status(400).json({ success: false, message: 'Validation failed', errorCode: 'VALIDATION_ERROR', errors });
    }
    req.body = parsed.data;
    next();
  };
}
```
- **Why `req.body = parsed.data`?** Strips unexpected fields and applies Zod defaults cleanly before the controller runs.

---

## 2. Utilities (`backend/src/utils/`)

### A. `comparator.js` (46 lines) — `[CRITICAL]`
```js
export function normalizeLineEndings(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function compareOutput(actual, expected, mode = 'TRIMMED') {
  const normActual = normalizeLineEndings(actual);
  const normExpected = normalizeLineEndings(expected);

  switch (mode) {
    case 'EXACT': return normActual === normExpected;
    case 'WHITESPACE_INSENSITIVE':
      return normActual.trim().split(/\s+/).join(' ') === normExpected.trim().split(/\s+/).join(' ');
    case 'TRIMMED':
    default: {
      const linesActual = normActual.trim().split('\n').map((l) => l.trimEnd());
      const linesExpected = normExpected.trim().split('\n').map((l) => l.trimEnd());
      if (linesActual.length !== linesExpected.length) return false;
      return linesActual.every((line, i) => line === linesExpected[i]);
    }
  }
}
```
- Prevents unfair `WRONG_ANSWER` verdicts caused by Windows `\r\n` vs Linux `\n` or trailing spaces!

### B. `ApiError.js` (14 lines) — `[IMPORTANT]`
```js
export class ApiError extends Error {
  constructor(statusCode, message, errorCode = 'ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.status = statusCode;
    this.errorCode = errorCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}
```

### C. `starterCode.js` (96 lines) — `[IMPORTANT]`
- Defines `SUPPORTED_LANGUAGES = ['java', 'python', 'javascript', 'c', 'cpp', 'sql']`, `DEFAULT_STARTER_CODE`, and `isUnattemptedCode(sourceCode, language, questionStarterCode)`:
  - Strips `/* ... */`, `//`, `#`, `--` comments and checks if code is empty or equals default starter skeleton.

### D. `logger.js` (99 lines) — `[SUPPORTING]`
- Intercepts `process.stdout.write` & `process.stderr.write` (with an `isIntercepting` flag to prevent infinite recursion!), stores the last `1000` lines in `logBuffer`, strips ANSI color codes, and detects severity (`error` / `warn` / `debug` / `info`).

---

## 3. Validators (`backend/src/validators/index.js`, 124 lines) — `[IMPORTANT]`

```js
export const loginSchema = z.object({
  identifier: z.string().min(1).optional(),
  email: z.string().min(1).optional(),
  loginId: z.string().min(1).optional(),
  studentId: z.string().min(1).optional(),
  facultyId: z.string().min(1).optional(),
  password: z.string().min(1),
}).refine((data) => data.identifier || data.email || data.loginId || data.studentId || data.facultyId, {
  message: "Student ID, Faculty ID, Admin ID, or Email is required",
  path: ["identifier"],
});

export const runCustomCodeSchema = z.object({
  questionId: z.string().optional(),
  language: z.enum(SUPPORTED_LANGUAGES),
  sourceCode: z.string().max(65536, 'Code exceeds 64KB maximum size'),
  customInput: z.string().max(65536, 'Input exceeds 64KB maximum size').optional().default(''),
});

export const examEventSchema = z.object({
  type: z.enum(['tab_switch', 'fullscreen_exit', 'page_refresh', 'exam_exit', 'blur', 'copy_paste']),
  details: z.string().optional(),
});
```
- Also defines `changePasswordSchema`, `examSchema` (`.passthrough()` preserves extra metadata fields), `questionSchema`, `testCaseSchema`, and `submitExamSchema`.

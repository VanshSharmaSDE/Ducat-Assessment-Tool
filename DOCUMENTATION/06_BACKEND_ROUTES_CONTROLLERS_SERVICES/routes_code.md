# Category 06 — All 7 Express Route Files (Actual Code)

All mounted under `/api` via `backend/src/routes/index.js`:

```js
router.get('/health', (req, res) => {
  res.status(200).json({ success: true, message: 'CodeAssess API is healthy', timestamp: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/exams', examRoutes);
router.use('/questions', questionRoutes);
router.use('/results', resultRoutes);
router.use('/admin', adminRoutes);
router.use('/faculty', adminRoutes); // Shares adminRoutes with role checks inside!
```

### `authRoutes.js` `[CRITICAL]`
```js
router.post('/login', authLimiter, validate(loginSchema), AuthController.login);
router.post('/refresh', AuthController.refreshToken);
router.post('/logout', AuthController.logout);
router.get('/me', authenticateUser, AuthController.getMe);
```

### `examRoutes.js` `[CRITICAL]`
```js
router.use(authenticateUser);
router.get('/', ExamController.getAvailableExams);
router.get('/practice', ExamController.getPracticeExams);
router.get('/:id', ExamController.getExamDetails);
router.post('/:id/start', ExamController.startExam);
router.post('/:id/event', validate(examEventSchema), ExamController.recordEvent);
router.post('/:id/run-code', validate(runCustomCodeSchema), ExamController.runCustomCode);
router.post('/:id/submit', validate(submitExamSchema), ExamController.submitExam);
```

### `userRoutes.js` `[IMPORTANT]`
```js
router.use(authenticateUser);
router.get('/profile', UserController.getProfile);
router.put('/profile', UserController.updateProfile);
router.post('/profile/picture', uploadProfilePicture.single('profilePicture'), UserController.uploadProfilePicture);
router.delete('/profile/picture', UserController.deleteProfilePicture);
router.put('/theme', UserController.updateTheme);
router.put('/student-restrictions', UserController.updateStudentRestrictions);
router.put('/change-password', validate(changePasswordSchema), UserController.changePassword);
```

### `questionRoutes.js` & `resultRoutes.js` `[CRITICAL]`
```js
// questionRoutes.js
router.use(authenticateUser);
router.get('/:id', QuestionController.getQuestionById);

// resultRoutes.js
router.use(authenticateUser);
router.get('/', ResultController.getMyResults);
router.get('/:id', ResultController.getResultDetails);
```

### `adminRoutes.js` `[CRITICAL]`
```js
const upload = multer({ storage: multer.memoryStorage() }); // Excel kept in RAM
router.use(authenticateUser, requireAdminOrFaculty);
```
- **Admin + Faculty:** `/analytics`, `/users/*`, `/students/*`, `/technologies/*`, `/batches/*`, `/exams/*`, `/questions/*`, `/questions/:questionId/testcases`, `/testcases/:id`, `/results/*`, `/submissions/*`, `GET /organizations`, `GET /organizations/:id`.
- **Admin ONLY (`requireAdmin`):** `POST/PUT/DELETE /organizations/*`, `/organizations/:id/faculty`, `/organizations/:id/remove-faculty`, `/organizations/:id/available-faculty`, and **all `/faculty/*` routes**.

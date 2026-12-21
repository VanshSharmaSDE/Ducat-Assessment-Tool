# Category 02 — Backend `server.js` & `socket.js` (Code-by-Code)

---

## 1. `backend/src/server.js` (156 lines) — `[CRITICAL]`

This is the **entry point** (`npm start` runs `node src/server.js`).

### A. ESM `__dirname` & Uploads Directory Setup (Lines 21–27)
```js
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../uploads');
const profilesDir = path.join(uploadsDir, 'profiles');
if (!fs.existsSync(profilesDir)) {
  fs.mkdirSync(profilesDir, { recursive: true });
}
```
- **What it does:** Because `package.json` uses `"type": "module"`, Node.js does not provide `__filename` or `__dirname` automatically. This reconstructs them and guarantees `backend/uploads/profiles` exists before any user uploads an avatar.
- **What if not there?** `multer` throws `ENOENT: no such file or directory` on the first profile picture upload on a fresh clone.
- **Importance:** `[CRITICAL]` for file uploads.

### B. Creating Express App + Raw HTTP Server (Lines 29–30)
```js
export const app = express();
const server = http.createServer(app);
```
- **What it does:** Wraps Express inside Node's built-in `http.createServer(app)`.
- **Why not `app.listen()`?** Because **Socket.IO attaches to `server`** so REST API (`/api/*`) and WebSockets (`/socket.io/*`) share the **exact same port (`5000`)**.
- **What if not there?** Socket.IO cannot attach to the server.

### C. Helmet & CORS Security Middleware (Lines 33–63)
```js
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
```
- **What it does:** Adds security headers (`X-Content-Type-Options`, `X-Frame-Options`, etc.) to block common browser attacks. Setting `crossOriginResourcePolicy: 'cross-origin'` is **essential** so the frontend (`localhost:5173`) can display avatar images served by the backend (`localhost:5000`).
- **What if removed?** Browser blocks loaded avatar images with `ERR_BLOCKED_BY_RESPONSE.NotSameOrigin`.

```js
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes(origin) ||
        /^https?:\/\/([a-zA-Z0-9-]+\.)*skillcodex\.tech(:\d+)?$/.test(origin) ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);
```
- **What it does:** Allows requests with credentials (auth headers/cookies) from `CLIENT_URL`, `skillcodex.tech` subdomains, and localhost.
- **Honest Developer Note:** Line 59 currently returns `callback(null, true)` even for unlisted origins, meaning CORS is effectively open to all origins. In a hardened production setup, change that line to `return callback(new Error('Not allowed by CORS'))`.

### D. Static Uploads, Body Parsing, Compression, Logging, Routes, Errors (Lines 66–96)
```js
const staticUploadsOptions = {
  setHeaders: (res) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Access-Control-Allow-Origin', '*');
  },
};
app.use('/uploads', express.static(uploadsDir, staticUploadsOptions));
app.use('/api/uploads', express.static(uploadsDir, staticUploadsOptions));

app.use(express.json({ limit: '512kb' }));
app.use(express.urlencoded({ extended: true, limit: '512kb' }));

app.use(compression());
if (config.env !== 'test') {
  app.use(morgan('dev'));
}

app.use('/api', generalLimiter);
app.use('/api', apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export const io = initSocket(server);
```
- **Why both `/uploads` and `/api/uploads`?** In production behind a reverse proxy (like Nginx), sometimes only `/api/*` is proxied to Node.js. Having both ensures avatars always load!
- **Why `limit: '512kb'`?** Protects RAM from huge malicious JSON payloads (note: Excel/image uploads use `multer`, not JSON parser, so they aren't blocked by this).
- **Order matters:** `notFoundHandler` and `errorHandler` **must** come *after* `app.use('/api', apiRouter)`, otherwise every valid API route would return `404`!

### E. Boot Sequence (`startServer`, Lines 99–128)
```js
export async function startServer() {
  try {
    await connectDB();

    seedPracticeExams(false).catch((err) => {
      logger.warn(`[Auto-Seed] Practice exams auto-seed failed: ${err.message}`);
    });

    await startContainerPool();
    startWorker();

    const port = config.port;
    server.listen(port, () => { /* banner logs */ });
  } catch (err) {
    logger.error(`Failed to start server: ${err.message}`, err);
    process.exit(1);
  }
}
```
1. **MongoDB first** — if DB fails, server exits immediately (`process.exit(1)`).
2. **Practice exams auto-seed** — runs in background (`catch`ed so it never blocks startup).
3. **Container pool** — starts warm Docker containers (non-fatal if Docker is stopped).
4. **Evaluation worker** — registers `processSubmissionJob` handler with the pool.
5. **Listen** — opens port `5000`.

### F. Graceful Shutdown & Test Safety (Lines 131–154)
```js
let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received - shutting down`);
  await stopContainerPool().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
```
- **Why `shuttingDown` guard?** Prevents double-cleanup if Ctrl+C is pressed twice.
- **What if removed?** Stopping the server leaves orphaned `codeassess-*` Docker containers consuming RAM.
- **`if (process.env.NODE_ENV !== 'test') startServer();`**: Lets Jest/Supertest import `app` without binding a port.

---

## 2. `backend/src/socket.js` (152 lines) — `[IMPORTANT]`

Handles real-time WebSocket communication using **Socket.IO Rooms**.

### A. Handshake Auth Middleware (Lines 37–52)
```js
ioInstance.use((socket, next) => {
  const headerToken = socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');
  const token = socket.handshake.auth?.token || socket.handshake.query?.token || headerToken;
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    socket.user = decoded;
    return next();
  } catch (err) {
    logger.debug(`Socket handshake token verification failed: ${err.message}`);
    return next();
  }
});
```
- **What it does:** Checks JWT in 3 places (`auth.token`, `query.token`, `Authorization` header).
- **Why `return next()` even when no token?** So the client can connect on page load *before* login, and then authenticate later using the `'authenticate'` event.

### B. Room Assignment (`joinUserRooms`, Lines 54–68)
```js
function joinUserRooms(socket, user) {
  if (!user) return;
  const uid = (user.userId || user._id || user.id)?.toString();
  if (uid) socket.join(`user:${uid}`);
  if (user.role === 'ADMIN') socket.join('admin-room');
  else if (user.role === 'FACULTY') socket.join('faculty-room');
}
```
- Creates targeted broadcast channels:
  - `user:<uid>` → private messages to one student/faculty/admin.
  - `admin-room` → live dashboard updates for admins (`admin:result_updated`).
  - `faculty-room` → faculty-specific events.

### C. Socket Events & Exported Emitters (Lines 70–152)
```js
socket.on('authenticate', (data) => { ... });
socket.on('logout', () => { ... });
socket.on('join-attempt', (attemptId) => {
  if (attemptId) socket.join(`attempt:${attemptId}`);
});
socket.on('leave-attempt', (attemptId) => {
  if (attemptId) socket.leave(`attempt:${attemptId}`);
});
```
- Exported helpers used by `evaluationWorker.js` and services:
  - `emitToAttempt(attemptId, event, data)` → sends to `attempt:<attemptId>`
  - `emitToUser(userId, event, data)` → sends to `user:<userId>`
  - `emitToAdmin(event, data)` → sends to `admin-room`
  - `emitToFaculty(event, data)` → sends to `faculty-room`
- **What if removed?** Students would have to manually refresh the page to see code evaluation finish, and Admin dashboards wouldn't auto-refresh.

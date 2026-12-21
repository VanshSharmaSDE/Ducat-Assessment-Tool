# Category 08 — Frontend Core, Routing, Axios, Contexts & Utils (Code-by-Code)

---

## 1. `frontend/vite.config.js` (24 lines) — `[CRITICAL]`
```js
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:5000', changeOrigin: true },
      '/uploads': { target: 'http://127.0.0.1:5000', changeOrigin: true },
      '/socket.io': { target: 'http://127.0.0.1:5000', ws: true, changeOrigin: true },
    },
  },
});
```
- Proxies REST API, uploaded avatar images, AND WebSockets (`ws: true`) to the backend during local development.
- *What if removed?* Every local API call, avatar, and Socket.IO connection fails with 404/CORS!

---

## 2. `frontend/src/main.jsx` (25 lines) — `[CRITICAL]`
```jsx
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <SocketProvider>
            <ModalProvider>
              <App />
            </ModalProvider>
          </SocketProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
```
- **Why this exact nesting order?** `ThemeProvider` and `SocketProvider` call `useAuth()`, so `AuthProvider` **must** wrap them.

---

## 3. `frontend/src/App.jsx` (178 lines) — `[CRITICAL]`
```jsx
export const getRoleHomeRoute = (role) => {
  if (role === 'ADMIN' || role === 'FACULTY') return '/admin';
  return '/dashboard';
};

function RequireAuth({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHomeRoute(user.role)} replace />;
  }
  return children;
}
```
- Protects:
  - `/exams/:id/take` (`ExamLayout`, roles `USER`, `FACULTY`, `ADMIN`)
  - `/dashboard`, `/exams`, `/practice`, `/exams/:id/instructions`, `/results`, `/results/:id`, `/faq`, `/profile`, `/settings` (`UserLayout`, role `USER`)
  - `/admin/*` (`AdminLayout`, roles `ADMIN`, `FACULTY`)
  - `/faculty/*` → redirects to `/admin`

---

## 4. `frontend/src/api/axios.js` (119 lines) — `[CRITICAL]`
```js
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // 1. Concurrent session terminated -> force logout
    if (error.response?.status === 401 && error.response?.data?.errorCode === 'SESSION_TERMINATED') {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      window.location.href = '/login?reason=concurrent_session';
      return Promise.reject(error);
    }

    // 2. Access token expired -> silent refresh + transparent retry
    if (error.response?.status === 401 && error.response?.data?.errorCode === 'TOKEN_EXPIRED' && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const res = await axios.post(`${getBaseUrl()}/auth/refresh`, { refreshToken });
          const newAccessToken = res.data.data.accessToken;
          localStorage.setItem('accessToken', newAccessToken);
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        } catch (refreshErr) {
          localStorage.clear();
          window.location.href = '/login';
        }
      }
    }
    // 3. Global modals for 413, ERR_NETWORK, 429, 403, 500+
    return Promise.reject(error);
  }
);
```
- Notice `originalRequest._retry = true`: prevents an infinite retry loop if the refreshed token somehow fails again!

---

## 5. Contexts (`frontend/src/context/`)

- **`AuthContext.jsx` (200 lines) — `[CRITICAL]`:**
  - `INACTIVITY_TIMEOUT_MS = 2 * 60 * 60 * 1000` (2-hour idle logout), synced across tabs via `window.addEventListener('storage', ...)`.
  - `login()` detects mobile vs laptop (`isMobileUA || screenWidth < 1024 || windowWidth < 1024`) and sends `deviceInfo` to backend.
- **`ThemeContext.jsx` (90 lines) — `[IMPORTANT]`:**
  - Adds/removes `'dark'` class on `document.documentElement` and persists via `PUT /users/theme`.
- **`SocketContext.jsx` (146 lines) — `[IMPORTANT]`:**
  - Connects Socket.IO, falls back to `api.<hostname>` if primary origin fails twice, re-authenticates on login/reconnect, kicks user on `'session:terminated'`.
- **`ModalContext.jsx` (267 lines) — `[IMPORTANT]`:**
  - Promise-based `showAlert` / `showConfirm` modals + `showGlobalAlert()` event bridge for non-React files like `axios.js`.

---

## 6. Layouts, ErrorBoundary & Utils

- **`ExamLayout.jsx` (13 lines):** Full-screen `h-screen w-screen overflow-hidden select-none` wrapper with `<ErrorBoundary fallbackUrl="/exams">`.
- **`UserLayout.jsx` & `AdminLayout.jsx`:** Sidebar/topbar portal shells for Students vs Admin/Faculty.
- **`ErrorBoundary.jsx` (78 lines):** Catches React render crashes inside the exam workspace and renders a recovery UI without losing server/localStorage progress.
- **`utils/imageUrl.js` (82 lines):** Resolves uploaded avatar paths across localhost proxy, env overrides, and `api.<domain>` production deployments; `handleAvatarError()` retries `/api/uploads/...` then falls back to initial placeholder.
- **`utils/resultPdfGenerator.js` (358 lines):** Uses `jsPDF` + `jspdf-autotable` to generate downloadable A4 PDF scorecards with color-coded statuses, candidate/exam metadata cards, termination warning banner (if applicable), and page numbers.

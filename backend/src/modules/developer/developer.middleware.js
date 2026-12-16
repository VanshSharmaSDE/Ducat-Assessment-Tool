import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import { DeveloperSetting } from './models/DeveloperSetting.js';
import { recordDeveloperAudit } from './utils/auditLogger.js';

export const DEV_SESSION_COOKIE = 'dev_session';
export const DEV_CSRF_COOKIE = 'dev_csrf';

export function getDevJwtSecret() {
  return (
    process.env.DEV_JWT_SECRET ||
    `${process.env.JWT_SECRET || 'dev_fallback_secret'}_developer_isolated_key_2026`
  );
}

export function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

export const devAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many developer authentication attempts. Please wait 15 minutes.',
    errorCode: 'DEV_AUTH_RATE_LIMITED',
  },
});

export const devSensitiveLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Developer control rate limit exceeded. Slow down.',
    errorCode: 'DEV_RATE_LIMITED',
  },
});

export async function requireDeveloperAuth(req, res, next) {
  try {
    const cookies = parseCookies(req.headers.cookie || '');
    const token = cookies[DEV_SESSION_COOKIE];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Developer authentication required',
        errorCode: 'DEV_AUTH_REQUIRED',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getDevJwtSecret(), { algorithms: ['HS256'] });
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: err.name === 'TokenExpiredError' ? 'Developer session expired' : 'Invalid developer session',
        errorCode: 'DEV_SESSION_INVALID',
      });
    }

    if (decoded.role !== 'DEVELOPER' || decoded.scope !== 'developer_control_center' || !decoded.mfaVerified) {
      await recordDeveloperAudit({
        developerId: decoded?.email || 'unknown',
        operationType: 'DEV_LOGIN_FAILED',
        targetResource: req.originalUrl,
        result: 'DENIED',
        req,
        metadata: { reason: 'Invalid developer token scope or MFA not verified' },
      });
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Developer identity required',
        errorCode: 'DEV_FORBIDDEN',
      });
    }

    // CSRF validation for state-changing HTTP methods
    const unsafeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
    if (unsafeMethods.has(req.method.toUpperCase())) {
      const csrfCookie = cookies[DEV_CSRF_COOKIE];
      const csrfHeader = req.headers['x-dev-csrf'];
      if (
        !csrfCookie ||
        !csrfHeader ||
        csrfCookie.length !== csrfHeader.length ||
        !crypto.timingSafeEqual(Buffer.from(csrfCookie), Buffer.from(String(csrfHeader)))
      ) {
        return res.status(403).json({
          success: false,
          message: 'Invalid or missing CSRF token',
          errorCode: 'DEV_CSRF_INVALID',
        });
      }
    }

    req.developer = {
      id: decoded.sub,
      email: decoded.email,
      role: 'DEVELOPER',
      sessionId: decoded.jti,
      expiresAt: decoded.exp ? new Date(decoded.exp * 1000).toISOString() : null,
    };

    next();
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Developer authorization error',
    });
  }
}

// Maintenance mode middleware (non-intrusive: allows /api/health & /api/developer/*)
let cachedMaintenance = { enabled: false, message: '', checkedAt: 0 };

export function invalidateMaintenanceCache() {
  cachedMaintenance.checkedAt = 0;
}

export async function maintenanceMiddleware(req, res, next) {
  if (
    req.path === '/health' ||
    req.path.startsWith('/developer') ||
    req.path === '/auth/refresh'
  ) {
    return next();
  }

  const now = Date.now();
  if (now - cachedMaintenance.checkedAt > 5000) {
    try {
      const setting = await DeveloperSetting.findOne({ key: 'maintenance_mode' }).lean();
      cachedMaintenance = {
        enabled: Boolean(setting?.value?.enabled),
        message: setting?.value?.message || 'System is currently undergoing scheduled maintenance.',
        checkedAt: now,
      };
    } catch {
      cachedMaintenance.checkedAt = now;
    }
  }

  if (cachedMaintenance.enabled) {
    return res.status(503).json({
      success: false,
      message: cachedMaintenance.message,
      errorCode: 'MAINTENANCE_MODE',
    });
  }

  next();
}

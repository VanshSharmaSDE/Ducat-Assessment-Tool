import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  DEV_SESSION_COOKIE,
  DEV_CSRF_COOKIE,
  getDevJwtSecret,
} from '../developer.middleware.js';
import { DeveloperSetting } from '../models/DeveloperSetting.js';
import {
  generateBase32Secret,
  verifyTOTP,
  buildOtpAuthUri,
} from '../utils/totp.js';
import { recordDeveloperAudit } from '../utils/auditLogger.js';

// In-memory brute-force tracking per IP
const failedAttemptsByIp = new Map();
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

function getClientIp(req) {
  return (
    req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    req?.ip ||
    req?.socket?.remoteAddress ||
    'unknown'
  );
}

function checkBruteForce(ip) {
  const rec = failedAttemptsByIp.get(ip);
  if (!rec) return;
  if (rec.lockedUntil && Date.now() < rec.lockedUntil) {
    const mins = Math.ceil((rec.lockedUntil - Date.now()) / 60000);
    const err = new Error(`Too many failed attempts. Locked for ${mins} minute(s).`);
    err.statusCode = 429;
    throw err;
  }
  if (rec.lockedUntil && Date.now() >= rec.lockedUntil) {
    failedAttemptsByIp.delete(ip);
  }
}

function recordFailedAttempt(ip) {
  const rec = failedAttemptsByIp.get(ip) || { count: 0, lockedUntil: null };
  rec.count += 1;
  if (rec.count >= MAX_FAILED_ATTEMPTS) {
    rec.lockedUntil = Date.now() + LOCKOUT_MS;
  }
  failedAttemptsByIp.set(ip, rec);
}

function clearFailedAttempts(ip) {
  failedAttemptsByIp.delete(ip);
}

function getProvisionedDeveloper() {
  const email = (process.env.DEV_EMAIL || 'developer@skillcodex.tech').trim().toLowerCase();
  const passwordHash = process.env.DEV_PASSWORD_HASH || '';
  const plainPassword = process.env.DEV_PASSWORD || '';
  const isConfigured = Boolean(passwordHash || plainPassword);

  return {
    id: 'dev-owner',
    email,
    passwordHash,
    plainPassword,
    isConfigured,
  };
}

export async function getMfaConfig() {
  const envSecret = process.env.DEV_MFA_SECRET?.trim();
  if (envSecret) {
    return { enabled: true, secret: envSecret, source: 'env' };
  }
  const dbSetting = await DeveloperSetting.findOne({ key: 'dev_mfa' }).lean();
  if (dbSetting?.value?.enabled && dbSetting?.value?.secret) {
    return { enabled: true, secret: dbSetting.value.secret, source: 'db' };
  }
  return { enabled: false, secret: null, source: 'none' };
}

export function issueSessionCookies(res, developerEmail) {
  const jti = crypto.randomUUID();
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const sessionTtl = process.env.DEV_SESSION_EXPIRES_IN || '4h';

  const token = jwt.sign(
    {
      sub: 'dev-owner',
      email: developerEmail,
      role: 'DEVELOPER',
      scope: 'developer_control_center',
      mfaVerified: true,
      jti,
    },
    getDevJwtSecret(),
    { expiresIn: sessionTtl, algorithm: 'HS256' }
  );

  const isProd = process.env.NODE_ENV === 'production';
  const maxAgeMs = 4 * 60 * 60 * 1000;

  res.cookie(DEV_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    maxAge: maxAgeMs,
    path: '/api/developer',
  });

  // CSRF token cookie is readable by JS on same origin to send in X-Dev-CSRF header
  res.cookie(DEV_CSRF_COOKIE, csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    maxAge: maxAgeMs,
    path: '/',
  });

  return { csrfToken, jti };
}

export function clearSessionCookies(res) {
  res.clearCookie(DEV_SESSION_COOKIE, { path: '/api/developer' });
  res.clearCookie(DEV_CSRF_COOKIE, { path: '/' });
}

export async function loginDeveloper({ email, password }, req, res) {
  const ip = getClientIp(req);
  checkBruteForce(ip);

  const dev = getProvisionedDeveloper();
  if (!dev.isConfigured) {
    const err = new Error(
      'Developer account is not provisioned. Set DEV_PASSWORD_HASH (or DEV_PASSWORD) in backend environment variables.'
    );
    err.statusCode = 503;
    throw err;
  }

  const normalizedEmail = String(email || '').trim().toLowerCase();
  const emailMatches = normalizedEmail === dev.email;

  let passwordMatches = false;
  if (dev.passwordHash) {
    passwordMatches = await bcrypt.compare(password, dev.passwordHash);
  } else if (dev.plainPassword) {
    const a = Buffer.from(password);
    const b = Buffer.from(dev.plainPassword);
    passwordMatches = a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  if (!emailMatches || !passwordMatches) {
    recordFailedAttempt(ip);
    await recordDeveloperAudit({
      developerId: normalizedEmail || 'unknown',
      operationType: 'DEV_LOGIN_FAILED',
      targetResource: '/api/developer/auth/login',
      result: 'FAILURE',
      req,
      metadata: { reason: 'Invalid developer credentials' },
    });
    const err = new Error('Invalid developer credentials');
    err.statusCode = 401;
    throw err;
  }

  clearFailedAttempts(ip);

  const mfa = await getMfaConfig();
  if (mfa.enabled) {
    // Issue short-lived 5-minute MFA challenge token
    const challengeToken = jwt.sign(
      {
        sub: dev.id,
        email: dev.email,
        purpose: 'dev_mfa_challenge',
      },
      getDevJwtSecret(),
      { expiresIn: '5m', algorithm: 'HS256' }
    );

    return {
      mfaRequired: true,
      challengeToken,
      developer: { email: dev.email },
    };
  }

  const { csrfToken } = issueSessionCookies(res, dev.email);
  await recordDeveloperAudit({
    developerId: dev.email,
    operationType: 'DEV_LOGIN_SUCCESS',
    targetResource: '/api/developer/auth/login',
    result: 'SUCCESS',
    req,
    metadata: { mfaEnabled: false },
  });

  return {
    mfaRequired: false,
    csrfToken,
    developer: {
      id: dev.id,
      email: dev.email,
      role: 'DEVELOPER',
      mfaEnabled: false,
    },
  };
}

export async function verifyDeveloperMfa({ challengeToken, code }, req, res) {
  const ip = getClientIp(req);
  checkBruteForce(ip);

  let decoded;
  try {
    decoded = jwt.verify(challengeToken, getDevJwtSecret(), { algorithms: ['HS256'] });
  } catch {
    const err = new Error('MFA challenge expired or invalid. Please sign in again.');
    err.statusCode = 401;
    throw err;
  }

  if (decoded.purpose !== 'dev_mfa_challenge') {
    const err = new Error('Invalid challenge token');
    err.statusCode = 401;
    throw err;
  }

  const mfa = await getMfaConfig();
  if (!mfa.enabled || !verifyTOTP(mfa.secret, code)) {
    recordFailedAttempt(ip);
    await recordDeveloperAudit({
      developerId: decoded.email,
      operationType: 'DEV_MFA_FAILED',
      targetResource: '/api/developer/auth/mfa/verify',
      result: 'FAILURE',
      req,
    });
    const err = new Error('Invalid 6-digit authenticator code');
    err.statusCode = 401;
    throw err;
  }

  clearFailedAttempts(ip);
  const { csrfToken } = issueSessionCookies(res, decoded.email);

  await recordDeveloperAudit({
    developerId: decoded.email,
    operationType: 'DEV_MFA_SUCCESS',
    targetResource: '/api/developer/auth/mfa/verify',
    result: 'SUCCESS',
    req,
  });

  return {
    csrfToken,
    developer: {
      id: decoded.sub,
      email: decoded.email,
      role: 'DEVELOPER',
      mfaEnabled: true,
    },
  };
}

export async function setupDeveloperMfa(developerEmail) {
  const secret = generateBase32Secret(20);
  const otpauthUri = buildOtpAuthUri({ secret, accountName: developerEmail });

  // Store pending secret until confirmed with a valid code
  await DeveloperSetting.findOneAndUpdate(
    { key: 'dev_mfa_pending' },
    { value: { secret, createdAt: new Date().toISOString() }, updatedBy: developerEmail },
    { upsert: true, new: true }
  );

  return { secret, otpauthUri };
}

export async function confirmDeveloperMfa(developerEmail, code, req) {
  const pending = await DeveloperSetting.findOne({ key: 'dev_mfa_pending' }).lean();
  if (!pending?.value?.secret) {
    const err = new Error('No pending MFA setup found. Generate a new secret first.');
    err.statusCode = 400;
    throw err;
  }

  if (!verifyTOTP(pending.value.secret, code)) {
    const err = new Error('Verification code is invalid. Ensure your authenticator clock is synced.');
    err.statusCode = 400;
    throw err;
  }

  await DeveloperSetting.findOneAndUpdate(
    { key: 'dev_mfa' },
    { value: { enabled: true, secret: pending.value.secret }, updatedBy: developerEmail },
    { upsert: true, new: true }
  );
  await DeveloperSetting.deleteOne({ key: 'dev_mfa_pending' });

  await recordDeveloperAudit({
    developerId: developerEmail,
    operationType: 'SECURITY_SETTING_CHANGE',
    targetResource: 'dev_mfa',
    result: 'SUCCESS',
    req,
    metadata: { action: 'MFA_ENABLED' },
  });

  return { enabled: true };
}

export async function disableDeveloperMfa(developerEmail, code, req) {
  const mfa = await getMfaConfig();
  if (mfa.source === 'env') {
    const err = new Error('MFA is enforced via DEV_MFA_SECRET environment variable and cannot be disabled from UI.');
    err.statusCode = 400;
    throw err;
  }
  if (!mfa.enabled || !verifyTOTP(mfa.secret, code)) {
    const err = new Error('Valid 6-digit MFA code required to disable MFA');
    err.statusCode = 400;
    throw err;
  }

  await DeveloperSetting.findOneAndUpdate(
    { key: 'dev_mfa' },
    { value: { enabled: false, secret: null }, updatedBy: developerEmail },
    { upsert: true }
  );

  await recordDeveloperAudit({
    developerId: developerEmail,
    operationType: 'SECURITY_SETTING_CHANGE',
    targetResource: 'dev_mfa',
    result: 'SUCCESS',
    req,
    metadata: { action: 'MFA_DISABLED' },
  });

  return { enabled: false };
}

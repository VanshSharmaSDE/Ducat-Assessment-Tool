import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Project root (CDT-Production)
export const PROJECT_ROOT = path.resolve(__dirname, '../../../../..');
export const BACKEND_ROOT = path.resolve(PROJECT_ROOT, 'backend');
export const FRONTEND_ROOT = path.resolve(PROJECT_ROOT, 'frontend');
export const DEV_BACKUPS_DIR = path.resolve(PROJECT_ROOT, '.dev-backups');
export const DEV_PREVIEW_DIR = path.resolve(PROJECT_ROOT, '.dev-preview');

// Authorized base roots (configurable via env, always resolved & normalized)
export function getAuthorizedRoots() {
  const envRoots = process.env.DEV_ALLOWED_ROOTS
    ? process.env.DEV_ALLOWED_ROOTS.split(',').map((r) => path.resolve(r.trim())).filter(Boolean)
    : [PROJECT_ROOT];
  return envRoots;
}

// Sensitive paths & patterns that MUST NEVER be read, listed, modified, or exposed
const BLOCKED_BASENAMES = new Set([
  '.env',
  '.env.local',
  '.env.production',
  '.env.development',
  '.env.test',
  'id_rsa',
  'id_ed25519',
  'authorized_keys',
  'known_hosts',
  'shadow',
  'passwd',
  'sudoers',
]);

const BLOCKED_EXTENSIONS = new Set(['.pem', '.key', '.p12', '.pfx', '.jks', '.crt']);

const BLOCKED_DIR_SEGMENTS = new Set(['node_modules', '.git', '.ssh', '.gnupg', '.dev-backups', '.dev-preview']);

// DevGuard security components protected from modification via the ordinary File Manager
const PROTECTED_DEVGUARD_PATTERNS = [
  /backend[\\/]src[\\/]modules[\\/]developer[\\/]developer\.middleware\.js$/i,
  /backend[\\/]src[\\/]modules[\\/]developer[\\/]utils[\\/]pathSecurity\.js$/i,
  /backend[\\/]src[\\/]modules[\\/]developer[\\/]utils[\\/]commandAllowlist\.js$/i,
  /backend[\\/]src[\\/]modules[\\/]developer[\\/]utils[\\/]auditLogger\.js$/i,
  /backend[\\/]src[\\/]modules[\\/]developer[\\/]utils[\\/]totp\.js$/i,
];

export const ALLOWED_TEXT_EXTENSIONS = new Set([
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.json',
  '.html',
  '.css',
  '.scss',
  '.md',
  '.txt',
  '.yml',
  '.yaml',
  '.conf',
  '.log',
  '.sh',
  '.sql',
  '.gitignore',
  '.eslintrc',
  '.prettierrc',
]);

export const CONFIG_FILE_EXTENSIONS = new Set(['.json', '.yml', '.yaml', '.conf', '.sh']);

export const MAX_READ_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_WRITE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function isSensitiveFilename(filePath) {
  const base = path.basename(filePath).toLowerCase();
  if (BLOCKED_BASENAMES.has(base) || base.startsWith('.env')) {
    return true;
  }
  const ext = path.extname(base).toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return true;
  }
  return false;
}

export function isDevGuardProtected(filePath) {
  const normalized = path.normalize(filePath);
  return PROTECTED_DEVGUARD_PATTERNS.some((re) => re.test(normalized));
}

export function isConfigFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const base = path.basename(filePath).toLowerCase();
  return CONFIG_FILE_EXTENSIONS.has(ext) || base.includes('config') || base === 'package.json';
}

export function isWithinAuthorizedRoot(targetPath) {
  const roots = getAuthorizedRoots();
  const normalizedTarget = path.resolve(targetPath);
  return roots.some((root) => {
    const normalizedRoot = path.resolve(root);
    return (
      normalizedTarget === normalizedRoot ||
      normalizedTarget.startsWith(normalizedRoot + path.sep)
    );
  });
}

/**
 * Resolves a relative or project-scoped path safely, blocking:
 * - Unauthorized absolute paths
 * - Path traversal (../)
 * - Symlink escapes outside authorized roots
 * - Blocked directories (.git, node_modules, .ssh, etc.)
 * - Sensitive files (.env*, *.pem, *.key, etc.)
 */
export function resolveSafePath(requestedPath = '', { allowNonExistent = false, writeOperation = false } = {}) {
  const raw = String(requestedPath || '').trim();

  // Reject null bytes
  if (raw.includes('\0')) {
    const err = new Error('Invalid path characters');
    err.statusCode = 400;
    throw err;
  }

  // Reject absolute paths unless explicitly inside authorized root (normalize relative to PROJECT_ROOT)
  let candidate;
  if (path.isAbsolute(raw)) {
    if (!isWithinAuthorizedRoot(raw)) {
      const err = new Error('Unauthorized absolute path rejected');
      err.statusCode = 403;
      throw err;
    }
    candidate = path.resolve(raw);
  } else {
    candidate = path.resolve(PROJECT_ROOT, raw);
  }

  if (!isWithinAuthorizedRoot(candidate)) {
    const err = new Error('Path traversal outside authorized directory is forbidden');
    err.statusCode = 403;
    throw err;
  }

  // Check blocked directory segments
  const relativeFromRoot = path.relative(PROJECT_ROOT, candidate);
  const segments = relativeFromRoot.split(path.sep).filter(Boolean);
  for (const seg of segments) {
    if (BLOCKED_DIR_SEGMENTS.has(seg)) {
      const err = new Error(`Access to restricted directory "${seg}" is forbidden`);
      err.statusCode = 403;
      throw err;
    }
  }

  // Block sensitive files (.env, keys, etc.)
  if (isSensitiveFilename(candidate)) {
    const err = new Error('Access to sensitive environment or credential files is forbidden');
    err.statusCode = 403;
    throw err;
  }

  // Block modifying DevGuard security components through ordinary file manager
  if (writeOperation && isDevGuardProtected(candidate)) {
    const err = new Error('Modification of DevGuard security components is forbidden');
    err.statusCode = 403;
    throw err;
  }

  // Symlink escape protection
  if (fs.existsSync(candidate)) {
    const real = fs.realpathSync(candidate);
    if (!isWithinAuthorizedRoot(real)) {
      const err = new Error('Symlink target escapes authorized directory');
      err.statusCode = 403;
      throw err;
    }
    return {
      absolutePath: real,
      relativePath: path.relative(PROJECT_ROOT, real).replace(/\\/g, '/'),
    };
  }

  if (!allowNonExistent) {
    const err = new Error('Target path does not exist');
    err.statusCode = 404;
    throw err;
  }

  // For new files/folders, verify existing parent directory via realpathSync
  const parentDir = path.dirname(candidate);
  if (fs.existsSync(parentDir)) {
    const realParent = fs.realpathSync(parentDir);
    if (!isWithinAuthorizedRoot(realParent)) {
      const err = new Error('Parent symlink target escapes authorized directory');
      err.statusCode = 403;
      throw err;
    }
  }

  return {
    absolutePath: candidate,
    relativePath: path.relative(PROJECT_ROOT, candidate).replace(/\\/g, '/'),
  };
}

import fs from 'fs';
import path from 'path';
import { DEV_BACKUPS_DIR, PROJECT_ROOT, resolveSafePath } from '../utils/pathSecurity.js';

function ensureBackupsDir() {
  if (!fs.existsSync(DEV_BACKUPS_DIR)) {
    fs.mkdirSync(DEV_BACKUPS_DIR, { recursive: true });
  }
}

export function createFileBackup(absoluteFilePath, reason = 'edit') {
  if (!fs.existsSync(absoluteFilePath)) return null;
  const stat = fs.statSync(absoluteFilePath);
  if (!stat.isFile()) return null;

  ensureBackupsDir();
  const rel = path.relative(PROJECT_ROOT, absoluteFilePath).replace(/\\/g, '/');
  const safeSlug = rel.replace(/[^a-zA-Z0-9._-]/g, '__');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupId = `${timestamp}__${reason}__${safeSlug}`;
  const backupPath = path.join(DEV_BACKUPS_DIR, backupId);

  fs.copyFileSync(absoluteFilePath, backupPath);

  const metaPath = `${backupPath}.meta.json`;
  fs.writeFileSync(
    metaPath,
    JSON.stringify({
      backupId,
      originalRelativePath: rel,
      reason,
      sizeBytes: stat.size,
      createdAt: new Date().toISOString(),
    }),
    'utf8'
  );

  return { backupId, originalRelativePath: rel, createdAt: new Date().toISOString() };
}

export function listFileBackups(filterRelativePath = null) {
  ensureBackupsDir();
  const entries = fs.readdirSync(DEV_BACKUPS_DIR);
  const backups = [];

  for (const name of entries) {
    if (!name.endsWith('.meta.json')) continue;
    try {
      const meta = JSON.parse(fs.readFileSync(path.join(DEV_BACKUPS_DIR, name), 'utf8'));
      if (filterRelativePath && meta.originalRelativePath !== filterRelativePath) continue;
      backups.push(meta);
    } catch {
      // ignore corrupted meta
    }
  }

  return backups.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 100);
}

export function restoreFileBackup(backupId) {
  ensureBackupsDir();
  if (!backupId || backupId.includes('..') || backupId.includes('/') || backupId.includes('\\')) {
    const err = new Error('Invalid backup ID');
    err.statusCode = 400;
    throw err;
  }

  const backupPath = path.join(DEV_BACKUPS_DIR, backupId);
  const metaPath = `${backupPath}.meta.json`;
  if (!fs.existsSync(backupPath) || !fs.existsSync(metaPath)) {
    const err = new Error('Backup not found');
    err.statusCode = 404;
    throw err;
  }

  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const resolved = resolveSafePath(meta.originalRelativePath, {
    allowNonExistent: true,
    writeOperation: true,
  });

  // Backup current state before restoring
  if (fs.existsSync(resolved.absolutePath)) {
    createFileBackup(resolved.absolutePath, 'pre-restore');
  } else {
    fs.mkdirSync(path.dirname(resolved.absolutePath), { recursive: true });
  }

  fs.copyFileSync(backupPath, resolved.absolutePath);
  return {
    restoredPath: resolved.relativePath,
    backupId,
    restoredAt: new Date().toISOString(),
  };
}

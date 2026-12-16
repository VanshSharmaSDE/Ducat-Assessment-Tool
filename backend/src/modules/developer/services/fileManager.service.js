import fs from 'fs';
import path from 'path';
import {
  resolveSafePath,
  isSensitiveFilename,
  isDevGuardProtected,
  isConfigFile,
  ALLOWED_TEXT_EXTENSIONS,
  MAX_READ_BYTES,
  MAX_WRITE_BYTES,
  PROJECT_ROOT,
} from '../utils/pathSecurity.js';
import { createFileBackup, listFileBackups, restoreFileBackup } from './backupManager.service.js';

const HIDDEN_DIRS = new Set(['node_modules', '.git', '.ssh', '.gnupg', '.dev-backups', '.dev-preview']);

export function listDirectory(requestedPath = '') {
  const { absolutePath, relativePath } = resolveSafePath(requestedPath, { allowNonExistent: false });
  const stat = fs.statSync(absolutePath);
  if (!stat.isDirectory()) {
    const err = new Error('Requested path is not a directory');
    err.statusCode = 400;
    throw err;
  }

  const entries = fs.readdirSync(absolutePath, { withFileTypes: true });
  const items = [];

  for (const entry of entries) {
    if (HIDDEN_DIRS.has(entry.name)) continue;
    if (isSensitiveFilename(entry.name)) continue;

    const full = path.join(absolutePath, entry.name);
    const rel = path.relative(PROJECT_ROOT, full).replace(/\\/g, '/');

    try {
      const s = fs.statSync(full);
      const isDir = entry.isDirectory();
      const ext = isDir ? '' : path.extname(entry.name).toLowerCase();
      items.push({
        name: entry.name,
        path: rel,
        type: isDir ? 'directory' : 'file',
        extension: ext,
        sizeBytes: isDir ? 0 : s.size,
        modifiedAt: s.mtime.toISOString(),
        isConfig: !isDir && isConfigFile(full),
        isDevGuardProtected: !isDir && isDevGuardProtected(full),
        isEditable: !isDir && (ALLOWED_TEXT_EXTENSIONS.has(ext) || entry.name === 'Dockerfile'),
      });
    } catch {
      // skip unreadable entries
    }
  }

  items.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return {
    currentPath: relativePath || '',
    items,
  };
}

export function readFileContent(requestedPath) {
  const { absolutePath, relativePath } = resolveSafePath(requestedPath, { allowNonExistent: false });
  const stat = fs.statSync(absolutePath);
  if (!stat.isFile()) {
    const err = new Error('Requested path is not a file');
    err.statusCode = 400;
    throw err;
  }
  if (stat.size > MAX_READ_BYTES) {
    const err = new Error(`File exceeds max preview size (${MAX_READ_BYTES / (1024 * 1024)} MB)`);
    err.statusCode = 413;
    throw err;
  }

  const ext = path.extname(absolutePath).toLowerCase();
  const base = path.basename(absolutePath);
  if (!ALLOWED_TEXT_EXTENSIONS.has(ext) && base !== 'Dockerfile' && ext !== '') {
    const err = new Error(`File extension "${ext}" is not supported for text editing`);
    err.statusCode = 415;
    throw err;
  }

  const content = fs.readFileSync(absolutePath, 'utf8');
  return {
    path: relativePath,
    name: base,
    extension: ext,
    sizeBytes: stat.size,
    modifiedAt: stat.mtime.toISOString(),
    isConfig: isConfigFile(absolutePath),
    isDevGuardProtected: isDevGuardProtected(absolutePath),
    content,
  };
}

export function writeFileContent({ path: requestedPath, content, confirmConfigChange }) {
  const byteSize = Buffer.byteLength(content, 'utf8');
  if (byteSize > MAX_WRITE_BYTES) {
    const err = new Error(`Content exceeds maximum allowed size (${MAX_WRITE_BYTES / (1024 * 1024)} MB)`);
    err.statusCode = 413;
    throw err;
  }

  const { absolutePath, relativePath } = resolveSafePath(requestedPath, {
    allowNonExistent: false,
    writeOperation: true,
  });

  const ext = path.extname(absolutePath).toLowerCase();
  const base = path.basename(absolutePath);
  if (!ALLOWED_TEXT_EXTENSIONS.has(ext) && base !== 'Dockerfile') {
    const err = new Error(`Editing files with extension "${ext}" is not permitted`);
    err.statusCode = 403;
    throw err;
  }

  if (isConfigFile(absolutePath) && !confirmConfigChange) {
    const err = new Error('Modifying configuration files requires explicit confirmation');
    err.statusCode = 400;
    err.errorCode = 'CONFIG_CONFIRMATION_REQUIRED';
    throw err;
  }

  const backup = createFileBackup(absolutePath, 'edit');
  fs.writeFileSync(absolutePath, content, 'utf8');
  const stat = fs.statSync(absolutePath);

  return {
    path: relativePath,
    sizeBytes: stat.size,
    modifiedAt: stat.mtime.toISOString(),
    backup,
  };
}

export function createEntry({ parentPath = '', name, type, content = '' }) {
  const targetRel = parentPath ? `${parentPath}/${name}` : name;
  const { absolutePath, relativePath } = resolveSafePath(targetRel, {
    allowNonExistent: true,
    writeOperation: true,
  });

  if (fs.existsSync(absolutePath)) {
    const err = new Error('A file or folder with that name already exists');
    err.statusCode = 409;
    throw err;
  }

  if (type === 'directory') {
    fs.mkdirSync(absolutePath, { recursive: false });
    return { path: relativePath, type: 'directory' };
  }

  const ext = path.extname(absolutePath).toLowerCase();
  if (ext && !ALLOWED_TEXT_EXTENSIONS.has(ext)) {
    const err = new Error(`Creating files with extension "${ext}" is not permitted`);
    err.statusCode = 403;
    throw err;
  }

  fs.writeFileSync(absolutePath, content || '', 'utf8');
  return { path: relativePath, type: 'file' };
}

export function renameEntry({ path: requestedPath, newName }) {
  const { absolutePath, relativePath } = resolveSafePath(requestedPath, {
    allowNonExistent: false,
    writeOperation: true,
  });

  const parentDir = path.dirname(relativePath);
  const newRel = parentDir && parentDir !== '.' ? `${parentDir}/${newName}` : newName;
  const target = resolveSafePath(newRel, { allowNonExistent: true, writeOperation: true });

  if (fs.existsSync(target.absolutePath)) {
    const err = new Error('Target name already exists');
    err.statusCode = 409;
    throw err;
  }

  createFileBackup(absolutePath, 'rename');
  fs.renameSync(absolutePath, target.absolutePath);
  return { oldPath: relativePath, newPath: target.relativePath };
}

export function moveEntry({ sourcePath, targetDir }) {
  const source = resolveSafePath(sourcePath, { allowNonExistent: false, writeOperation: true });
  const destDir = resolveSafePath(targetDir, { allowNonExistent: false, writeOperation: true });

  if (!fs.statSync(destDir.absolutePath).isDirectory()) {
    const err = new Error('Target destination must be a directory');
    err.statusCode = 400;
    throw err;
  }

  const baseName = path.basename(source.absolutePath);
  const newRel = destDir.relativePath ? `${destDir.relativePath}/${baseName}` : baseName;
  const dest = resolveSafePath(newRel, { allowNonExistent: true, writeOperation: true });

  if (fs.existsSync(dest.absolutePath)) {
    const err = new Error('A file with that name already exists in the destination folder');
    err.statusCode = 409;
    throw err;
  }

  createFileBackup(source.absolutePath, 'move');
  fs.renameSync(source.absolutePath, dest.absolutePath);
  return { oldPath: source.relativePath, newPath: dest.relativePath };
}

export function deleteFileEntry(requestedPath) {
  const { absolutePath, relativePath } = resolveSafePath(requestedPath, {
    allowNonExistent: false,
    writeOperation: true,
  });

  const stat = fs.statSync(absolutePath);
  if (stat.isDirectory()) {
    // Requirement: Do not recursively delete arbitrary directories
    const entries = fs.readdirSync(absolutePath);
    if (entries.length > 0) {
      const err = new Error('Recursive deletion of non-empty directories is forbidden for safety');
      err.statusCode = 403;
      throw err;
    }
    fs.rmdirSync(absolutePath);
    return { deletedPath: relativePath, type: 'directory', backup: null };
  }

  const backup = createFileBackup(absolutePath, 'delete');
  fs.unlinkSync(absolutePath);
  return { deletedPath: relativePath, type: 'file', backup };
}

export function getDownloadableFilePath(requestedPath) {
  const { absolutePath, relativePath } = resolveSafePath(requestedPath, { allowNonExistent: false });
  const stat = fs.statSync(absolutePath);
  if (!stat.isFile()) {
    const err = new Error('Only files can be downloaded');
    err.statusCode = 400;
    throw err;
  }
  return { absolutePath, relativePath, fileName: path.basename(absolutePath) };
}

export function saveUploadedFile(targetDir, originalName, buffer) {
  const safeName = path.basename(originalName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const ext = path.extname(safeName).toLowerCase();
  if (!ALLOWED_TEXT_EXTENSIONS.has(ext)) {
    const err = new Error(`Upload extension "${ext}" is not allowed`);
    err.statusCode = 403;
    throw err;
  }

  const rel = targetDir ? `${targetDir}/${safeName}` : safeName;
  const { absolutePath, relativePath } = resolveSafePath(rel, {
    allowNonExistent: true,
    writeOperation: true,
  });

  if (fs.existsSync(absolutePath)) {
    createFileBackup(absolutePath, 'upload-overwrite');
  }
  fs.writeFileSync(absolutePath, buffer);
  return { path: relativePath, sizeBytes: buffer.length };
}

export { listFileBackups, restoreFileBackup };

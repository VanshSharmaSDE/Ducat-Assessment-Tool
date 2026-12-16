import fs from 'fs';
import path from 'path';
import os from 'os';
import { BACKEND_ROOT } from '../utils/pathSecurity.js';
import { runAllowlistedCommand } from '../utils/commandAllowlist.js';

const SENSITIVE_PATTERNS = [
  /(password|secret|token|api[_-]?key|jwt[_-]?secret|mongo[_-]?uri)\s*[:=]\s*[^\s,;]+/gi,
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
];

function redactSensitiveData(line) {
  let sanitized = String(line || '');
  for (const re of SENSITIVE_PATTERNS) {
    sanitized = sanitized.replace(re, (match, key) =>
      key ? `${key}=[REDACTED]` : 'Bearer [REDACTED]'
    );
  }
  return sanitized;
}

function detectLogLevel(line) {
  const lower = line.toLowerCase();
  if (lower.includes('error') || lower.includes('fatal') || lower.includes('uncaught') || lower.includes(' 500 ')) {
    return 'error';
  }
  if (lower.includes('warn') || lower.includes('deprecat')) {
    return 'warn';
  }
  if (lower.includes('debug')) {
    return 'debug';
  }
  return 'info';
}

export function getAuthorizedLogSources() {
  const home = os.homedir();
  const candidates = [
    {
      id: 'app-combined',
      label: 'Application Logs (Backend)',
      path: path.join(BACKEND_ROOT, 'logs', 'combined.log'),
      kind: 'file',
    },
    {
      id: 'app-error',
      label: 'Application Error Logs',
      path: path.join(BACKEND_ROOT, 'logs', 'error.log'),
      kind: 'file',
    },
    {
      id: 'devguard-audit',
      label: 'DevGuard / Developer Activity',
      path: path.join(BACKEND_ROOT, 'logs', 'devguard.log'),
      kind: 'file',
    },
    {
      id: 'pm2-out',
      label: 'PM2 Application Out Logs',
      path: process.env.DEV_PM2_OUT_LOG || path.join(home, '.pm2', 'logs', 'backend-out.log'),
      kind: 'file',
    },
    {
      id: 'pm2-err',
      label: 'PM2 Error Logs',
      path: process.env.DEV_PM2_ERR_LOG || path.join(home, '.pm2', 'logs', 'backend-error.log'),
      kind: 'file',
    },
    {
      id: 'nginx-access',
      label: 'Nginx Access Logs',
      path: process.env.DEV_NGINX_ACCESS_LOG || '/var/log/nginx/access.log',
      kind: 'file',
    },
    {
      id: 'nginx-error',
      label: 'Nginx Error Logs',
      path: process.env.DEV_NGINX_ERROR_LOG || '/var/log/nginx/error.log',
      kind: 'file',
    },
  ];

  return candidates.map((src) => ({
    id: src.id,
    label: src.label,
    path: src.path,
    available: fs.existsSync(src.path),
  }));
}

function tailFileLines(filePath, maxLines = 200) {
  if (!fs.existsSync(filePath)) return [];
  const stat = fs.statSync(filePath);
  const chunkSize = Math.min(stat.size, 256 * 1024); // Read at most last 256KB
  if (chunkSize === 0) return [];

  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(chunkSize);
    fs.readSync(fd, buffer, 0, chunkSize, stat.size - chunkSize);
    const text = buffer.toString('utf8');
    const lines = text.split(/\r?\n/).filter(Boolean);
    return lines.slice(-maxLines);
  } finally {
    fs.closeSync(fd);
  }
}

export async function readLogs({ sourceId = 'app-combined', level = 'all', search = '', limit = 200 }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 200, 20), 500);
  const sources = getAuthorizedLogSources();
  const source = sources.find((s) => s.id === sourceId);

  let rawLines = [];
  let available = false;

  if (source && source.available) {
    available = true;
    rawLines = tailFileLines(source.path, safeLimit);
  } else if (sourceId.startsWith('docker:')) {
    const containerName = sourceId.slice('docker:'.length).replace(/[^a-zA-Z0-9._-]/g, '');
    const res = await runAllowlistedCommand('docker', ['logs', '--tail', String(safeLimit), containerName], {
      timeout: 4000,
    });
    if (res.ok) {
      available = true;
      rawLines = (res.stdout || res.stderr || '').split(/\r?\n/).filter(Boolean);
    }
  }

  const parsed = rawLines
    .map((raw, idx) => {
      const text = redactSensitiveData(raw);
      const detectedLevel = detectLogLevel(text);
      return {
        id: `${sourceId}-${idx}-${text.length}`,
        timestamp: new Date().toISOString(),
        level: detectedLevel,
        message: text,
      };
    })
    .filter((entry) => (level === 'all' ? true : entry.level === level))
    .filter((entry) => (!search ? true : entry.message.toLowerCase().includes(search.toLowerCase())));

  return {
    sourceId,
    available,
    entries: parsed.slice(-safeLimit),
  };
}

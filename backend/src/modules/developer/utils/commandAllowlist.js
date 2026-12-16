import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

// Strictly allowlisted binaries — NO arbitrary shell execution (shell: false)
const ALLOWED_BINARIES = new Set([
  'pm2',
  'docker',
  'nginx',
  'systemctl',
  'df',
  'free',
  'uptime',
  'uname',
  'lsb_release',
  'git',
  'npm',
  'node',
  'openssl',
  'ps',
  'hostname',
]);

export async function runAllowlistedCommand(binary, args = [], options = {}) {
  if (!ALLOWED_BINARIES.has(binary)) {
    const err = new Error(`Command "${binary}" is not in the developer allowlist`);
    err.statusCode = 403;
    throw err;
  }

  const safeArgs = (args || []).map((a) => String(a));
  const timeout = options.timeout ?? 10000;
  const maxBuffer = options.maxBuffer ?? 2 * 1024 * 1024;
  const cwd = options.cwd || process.cwd();
  const resolvedBinary =
    process.platform === 'win32' && (binary === 'npm' || binary === 'pm2')
      ? `${binary}.cmd`
      : binary;

  try {
    const { stdout, stderr } = await execFileAsync(resolvedBinary, safeArgs, {
      cwd,
      timeout,
      maxBuffer,
      windowsHide: true,
      shell: false,
    });
    return { ok: true, stdout: stdout || '', stderr: stderr || '' };
  } catch (err) {
    return {
      ok: false,
      stdout: err.stdout || '',
      stderr: err.stderr || err.message || 'Command failed',
      code: err.code,
      killed: Boolean(err.killed),
    };
  }
}

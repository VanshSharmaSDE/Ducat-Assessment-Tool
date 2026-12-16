import { runAllowlistedCommand } from '../utils/commandAllowlist.js';

function getAllowedPm2Apps() {
  if (!process.env.DEV_ALLOWED_PM2_APPS) return null;
  return new Set(
    process.env.DEV_ALLOWED_PM2_APPS.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

export async function listProcesses() {
  const pm2Res = await runAllowlistedCommand('pm2', ['jlist'], { timeout: 4000 });

  if (!pm2Res.ok) {
    // Fallback to current Node process when PM2 is not installed (e.g., local Windows dev)
    const mem = process.memoryUsage();
    return {
      pm2Available: false,
      message: 'PM2 is not installed or no PM2 daemon is running on this host. Showing active Node.js runtime process.',
      processes: [
        {
          pm_id: 0,
          name: 'coding-assessment-backend (direct)',
          pid: process.pid,
          status: 'online',
          cpu: 0,
          memoryBytes: mem.rss,
          uptimeMs: Math.floor(process.uptime() * 1000),
          restarts: 0,
          mode: 'fork',
          manageable: false,
        },
      ],
    };
  }

  let list = [];
  try {
    list = JSON.parse(pm2Res.stdout || '[]');
  } catch {
    list = [];
  }

  const allowedSet = getAllowedPm2Apps();

  const processes = list.map((p) => {
    const name = p.name || `pm2-${p.pm_id}`;
    const pmUptime = p.pm2_env?.pm_uptime ? Date.now() - p.pm2_env.pm_uptime : 0;
    const isAllowed = allowedSet ? allowedSet.has(name) : true;
    return {
      pm_id: p.pm_id,
      name,
      pid: p.pid || 0,
      status: p.pm2_env?.status || 'unknown',
      cpu: Number(p.monit?.cpu || 0),
      memoryBytes: Number(p.monit?.memory || 0),
      uptimeMs: Math.max(0, pmUptime),
      restarts: Number(p.pm2_env?.restart_time || 0),
      mode: p.pm2_env?.exec_mode || 'fork',
      manageable: isAllowed,
    };
  });

  return {
    pm2Available: true,
    processes,
  };
}

export async function controlProcess(name, action) {
  const allowedActions = new Set(['start', 'stop', 'restart']);
  if (!allowedActions.has(action)) {
    const err = new Error('Invalid process action');
    err.statusCode = 400;
    throw err;
  }

  const current = await listProcesses();
  if (!current.pm2Available) {
    const err = new Error('PM2 is not available on this host');
    err.statusCode = 503;
    throw err;
  }

  const target = current.processes.find((p) => p.name === name);
  if (!target) {
    const err = new Error(`Process "${name}" is not a registered PM2 process`);
    err.statusCode = 404;
    throw err;
  }

  if (!target.manageable) {
    const err = new Error(`Process "${name}" is not authorized in DEV_ALLOWED_PM2_APPS`);
    err.statusCode = 403;
    throw err;
  }

  const res = await runAllowlistedCommand('pm2', [action, name], { timeout: 15000 });
  if (!res.ok) {
    const err = new Error(res.stderr || `Failed to ${action} process ${name}`);
    err.statusCode = 500;
    throw err;
  }

  return {
    name,
    action,
    output: res.stdout,
  };
}

export async function getProcessLogs(name, lines = 100) {
  const safeLines = Math.min(Math.max(Number(lines) || 100, 10), 500);
  const current = await listProcesses();
  if (!current.pm2Available) {
    return { name, lines: [], pm2Available: false };
  }
  const target = current.processes.find((p) => p.name === name);
  if (!target) {
    const err = new Error(`Process "${name}" not found`);
    err.statusCode = 404;
    throw err;
  }

  const res = await runAllowlistedCommand('pm2', ['logs', name, '--nostream', '--lines', String(safeLines)], {
    timeout: 5000,
  });

  return {
    name,
    pm2Available: true,
    lines: (res.stdout || res.stderr || '').split('\n').filter(Boolean),
  };
}

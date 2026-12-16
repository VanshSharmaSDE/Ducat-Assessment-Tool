import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { getSystemSnapshot } from '../utils/systemInfo.js';
import { runAllowlistedCommand } from '../utils/commandAllowlist.js';
import { BACKEND_ROOT, FRONTEND_ROOT, PROJECT_ROOT } from '../utils/pathSecurity.js';

function readPackageJson(dir) {
  try {
    const p = path.join(dir, 'package.json');
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf8'));
    }
  } catch {
    // ignore
  }
  return null;
}

export async function getDockerInfo() {
  const versionRes = await runAllowlistedCommand('docker', ['info', '--format', '{{.ServerVersion}}'], {
    timeout: 3000,
  });
  if (!versionRes.ok) {
    return { installed: false, available: false, containers: [], runningCount: 0, stoppedCount: 0 };
  }

  const psRes = await runAllowlistedCommand(
    'docker',
    ['ps', '-a', '--format', '{{.ID}}|{{.Names}}|{{.Image}}|{{.State}}|{{.Status}}'],
    { timeout: 4000 }
  );

  const statsRes = await runAllowlistedCommand(
    'docker',
    ['stats', '--no-stream', '--format', '{{.Name}}|{{.CPUPerc}}|{{.MemUsage}}|{{.MemPerc}}'],
    { timeout: 4000 }
  );

  const statsMap = new Map();
  if (statsRes.ok) {
    for (const line of statsRes.stdout.split('\n').filter(Boolean)) {
      const [name, cpu, memUsage, memPerc] = line.split('|');
      if (name) statsMap.set(name.trim(), { cpu: cpu?.trim(), memUsage: memUsage?.trim(), memPerc: memPerc?.trim() });
    }
  }

  const containers = [];
  if (psRes.ok) {
    for (const line of psRes.stdout.split('\n').filter(Boolean)) {
      const [id, name, image, state, status] = line.split('|');
      const s = statsMap.get(name?.trim()) || {};
      containers.push({
        id: id?.trim(),
        name: name?.trim(),
        image: image?.trim(),
        state: state?.trim(),
        status: status?.trim(),
        cpu: s.cpu || '0.00%',
        memUsage: s.memUsage || 'N/A',
        memPerc: s.memPerc || '0.00%',
      });
    }
  }

  return {
    installed: true,
    available: true,
    serverVersion: versionRes.stdout.trim(),
    containers,
    runningCount: containers.filter((c) => c.state === 'running').length,
    stoppedCount: containers.filter((c) => c.state !== 'running').length,
  };
}

export async function getTopProcesses() {
  if (process.platform === 'linux') {
    const res = await runAllowlistedCommand(
      'ps',
      ['-eo', 'pid,comm,%cpu,%mem,rss,etime', '--sort=-%cpu'],
      { timeout: 3000 }
    );
    if (res.ok) {
      const lines = res.stdout.trim().split('\n').slice(1, 16);
      return lines.map((line) => {
        const parts = line.trim().split(/\s+/);
        return {
          pid: Number(parts[0]),
          command: parts[1],
          cpuPercent: Number(parts[2] || 0),
          memPercent: Number(parts[3] || 0),
          rssKb: Number(parts[4] || 0),
          elapsed: parts[5] || '',
        };
      });
    }
  }

  // Current Node process fallback (e.g. Windows dev)
  const mem = process.memoryUsage();
  return [
    {
      pid: process.pid,
      command: 'node (api-server)',
      cpuPercent: 0,
      memPercent: Number(((mem.rss / (1024 * 1024 * 1024)) * 100).toFixed(2)),
      rssKb: Math.round(mem.rss / 1024),
      elapsed: `${Math.floor(process.uptime())}s`,
    },
  ];
}

export async function getApplicationOverviewSummary() {
  const backendPkg = readPackageJson(BACKEND_ROOT);
  const frontendPkg = readPackageJson(FRONTEND_ROOT);
  const frontendDistExists = fs.existsSync(path.join(FRONTEND_ROOT, 'dist', 'index.html'));

  const [npmRes, pm2Res, nginxRes] = await Promise.all([
    runAllowlistedCommand('npm', ['-v'], { timeout: 2500 }),
    runAllowlistedCommand('pm2', ['jlist'], { timeout: 3000 }),
    process.platform === 'linux'
      ? runAllowlistedCommand('systemctl', ['is-active', 'nginx'], { timeout: 2500 })
      : Promise.resolve({ ok: false, stdout: 'unavailable' }),
  ]);

  let pm2Status = 'unavailable';
  let pm2Count = 0;
  if (pm2Res.ok) {
    try {
      const list = JSON.parse(pm2Res.stdout || '[]');
      pm2Count = Array.isArray(list) ? list.length : 0;
      const online = list.filter((p) => p?.pm2_env?.status === 'online').length;
      pm2Status = pm2Count === 0 ? 'no-processes' : online === pm2Count ? 'online' : 'degraded';
    } catch {
      pm2Status = 'unknown';
    }
  }

  // SSL certificate expiry check (if domain configured)
  let sslExpiry = null;
  const sslCertPath = process.env.DEV_SSL_CERT_PATH;
  if (sslCertPath && fs.existsSync(sslCertPath)) {
    const sslRes = await runAllowlistedCommand('openssl', ['x509', '-enddate', '-noout', '-in', sslCertPath], {
      timeout: 3000,
    });
    if (sslRes.ok) {
      const match = sslRes.stdout.match(/notAfter=(.+)/);
      if (match) {
        const expiryDate = new Date(match[1].trim());
        sslExpiry = {
          expiresAt: expiryDate.toISOString(),
          daysRemaining: Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
        };
      }
    }
  }

  const mongoStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const mongoStatus = mongoStates[mongoose.connection.readyState] || 'unknown';

  return {
    name: backendPkg?.name || 'SkillCodex Platform',
    version: backendPkg?.version || '1.0.0',
    frontendVersion: frontendPkg?.version || '1.0.0',
    deploymentPath: PROJECT_ROOT,
    nodeVersion: process.version,
    npmVersion: npmRes.ok ? npmRes.stdout.trim() : 'unavailable',
    backendUptimeSeconds: Math.floor(process.uptime()),
    pm2Status,
    pm2ProcessCount: pm2Count,
    frontendDeploymentStatus: frontendDistExists ? 'built' : 'dev-or-unbuilt',
    mongoStatus,
    nginxStatus: nginxRes.ok ? nginxRes.stdout.trim() : 'unavailable',
    sslExpiry,
    environment: process.env.NODE_ENV || 'development',
  };
}

export async function getDeveloperOverview() {
  const [system, application, docker] = await Promise.all([
    getSystemSnapshot(),
    getApplicationOverviewSummary(),
    getDockerInfo(),
  ]);

  return {
    system,
    application,
    docker,
  };
}

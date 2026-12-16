import os from 'os';
import fs from 'fs';
import { runAllowlistedCommand } from './commandAllowlist.js';
import { PROJECT_ROOT } from './pathSecurity.js';

let prevCpuSnapshot = null;
let cachedSnapshot = null;
let cachedAt = 0;
let inflightPromise = null;

const CACHE_TTL_MS = 2500;

function sampleCpuTimes() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    for (const type of Object.keys(cpu.times)) {
      total += cpu.times[type];
    }
    idle += cpu.times.idle;
  }
  return { idle, total, count: cpus.length, model: cpus[0]?.model || 'Unknown CPU' };
}

export function getCpuUsagePercent() {
  const current = sampleCpuTimes();
  if (!prevCpuSnapshot) {
    prevCpuSnapshot = current;
    return { usagePercent: 0, cores: current.count, model: current.model };
  }
  const idleDiff = current.idle - prevCpuSnapshot.idle;
  const totalDiff = current.total - prevCpuSnapshot.total;
  prevCpuSnapshot = current;
  const usage = totalDiff > 0 ? Math.max(0, Math.min(100, ((totalDiff - idleDiff) / totalDiff) * 100)) : 0;
  return {
    usagePercent: Number(usage.toFixed(1)),
    cores: current.count,
    model: current.model,
  };
}

export async function getSystemSnapshot(force = false) {
  const now = Date.now();
  if (!force && cachedSnapshot && now - cachedAt < CACHE_TTL_MS) {
    return cachedSnapshot;
  }
  if (inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    const cpu = getCpuUsagePercent();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;

    // Network interfaces
    const nets = os.networkInterfaces();
    const ipAddresses = [];
    for (const [iface, addrs] of Object.entries(nets)) {
      for (const addr of addrs || []) {
        if (!addr.internal && (addr.family === 'IPv4' || addr.family === 4)) {
          ipAddresses.push({ interface: iface, address: addr.address, mac: addr.mac });
        }
      }
    }

    // Ubuntu / OS release
    let osDistro = `${os.type()} ${os.release()}`;
    if (process.platform === 'linux' && fs.existsSync('/etc/os-release')) {
      try {
        const content = fs.readFileSync('/etc/os-release', 'utf8');
        const match = content.match(/PRETTY_NAME="([^"]+)"/);
        if (match) osDistro = match[1];
      } catch {
        // ignore
      }
    }

    // Disk & Swap on Linux (fallback to Node statfsSync on Node 18.15+ / Windows)
    let disk = { totalBytes: 0, usedBytes: 0, freeBytes: 0, usagePercent: 0, mount: PROJECT_ROOT };
    try {
      if (typeof fs.statfsSync === 'function') {
        const stats = fs.statfsSync(PROJECT_ROOT);
        const totalBytes = Number(stats.blocks) * Number(stats.bsize);
        const freeBytes = Number(stats.bavail) * Number(stats.bsize);
        const usedBytes = Math.max(0, totalBytes - freeBytes);
        disk = {
          totalBytes,
          usedBytes,
          freeBytes,
          usagePercent: totalBytes > 0 ? Number(((usedBytes / totalBytes) * 100).toFixed(1)) : 0,
          mount: PROJECT_ROOT,
        };
      }
    } catch {
      // ignore
    }

    let swap = { totalBytes: 0, usedBytes: 0, freeBytes: 0, available: false };
    let networkStats = { rxBytes: null, txBytes: null, available: false };
    if (process.platform === 'linux') {
      const freeRes = await runAllowlistedCommand('free', ['-b'], { timeout: 3000 });
      if (freeRes.ok) {
        const swapLine = freeRes.stdout.split('\n').find((l) => l.startsWith('Swap:'));
        if (swapLine) {
          const parts = swapLine.trim().split(/\s+/);
          const totalS = Number(parts[1] || 0);
          const usedS = Number(parts[2] || 0);
          const freeS = Number(parts[3] || 0);
          swap = { totalBytes: totalS, usedBytes: usedS, freeBytes: freeS, available: true };
        }
      }

      if (fs.existsSync('/proc/net/dev')) {
        try {
          const netDev = fs.readFileSync('/proc/net/dev', 'utf8').split('\n').slice(2);
          let rx = 0;
          let tx = 0;
          for (const line of netDev) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('lo:')) continue;
            const parts = trimmed.split(/[:\s]+/).filter(Boolean);
            if (parts.length >= 10) {
              rx += Number(parts[1] || 0);
              tx += Number(parts[9] || 0);
            }
          }
          networkStats = { rxBytes: rx, txBytes: tx, available: true };
        } catch {
          // ignore
        }
      }
    }

    const result = {
      hostname: os.hostname(),
      platform: process.platform,
      arch: os.arch(),
      osDistro,
      uptimeSeconds: os.uptime(),
      loadAverage: os.loadavg().map((n) => Number(n.toFixed(2))),
      cpu,
      memory: {
        totalBytes: totalMem,
        usedBytes: usedMem,
        freeBytes: freeMem,
        usagePercent: totalMem > 0 ? Number(((usedMem / totalMem) * 100).toFixed(1)) : 0,
      },
      swap,
      disk,
      network: {
        interfaces: ipAddresses,
        ...networkStats,
      },
      systemTime: new Date().toISOString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      collectedAt: Date.now(),
    };

    cachedSnapshot = result;
    cachedAt = Date.now();
    return result;
  })().finally(() => {
    inflightPromise = null;
  });

  return inflightPromise;
}

import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { DeveloperSetting } from '../models/DeveloperSetting.js';
import { invalidateMaintenanceCache } from '../developer.middleware.js';
import { getApplicationOverviewSummary, getDockerInfo } from './serverMonitor.service.js';
import { getSystemSnapshot } from '../utils/systemInfo.js';
import { runAllowlistedCommand } from '../utils/commandAllowlist.js';
import { BACKEND_ROOT, FRONTEND_ROOT } from '../utils/pathSecurity.js';

export async function getMaintenanceStatus() {
  const doc = await DeveloperSetting.findOne({ key: 'maintenance_mode' }).lean();
  return {
    enabled: Boolean(doc?.value?.enabled),
    message: doc?.value?.message || 'System is currently undergoing scheduled maintenance. Please check back shortly.',
    updatedAt: doc?.updatedAt || null,
    updatedBy: doc?.updatedBy || null,
  };
}

export async function setMaintenanceStatus({ enabled, message }, developerEmail) {
  const payload = {
    enabled: Boolean(enabled),
    message:
      (message || '').trim() ||
      'System is currently undergoing scheduled maintenance. Please check back shortly.',
  };

  const doc = await DeveloperSetting.findOneAndUpdate(
    { key: 'maintenance_mode' },
    { value: payload, updatedBy: developerEmail },
    { upsert: true, new: true }
  );

  invalidateMaintenanceCache();

  return {
    enabled: payload.enabled,
    message: payload.message,
    updatedAt: doc.updatedAt,
    updatedBy: doc.updatedBy,
  };
}

export async function getApplicationStatus() {
  const [summary, maintenance] = await Promise.all([
    getApplicationOverviewSummary(),
    getMaintenanceStatus(),
  ]);

  return {
    ...summary,
    maintenance,
    configurationStatus: {
      nodeEnv: process.env.NODE_ENV || 'development',
      port: process.env.PORT || '5000',
      clientUrlConfigured: Boolean(process.env.CLIENT_URL),
      mongoConfigured: Boolean(process.env.MONGO_URI),
      jwtConfigured: Boolean(process.env.JWT_SECRET),
      devMfaConfigured: Boolean(process.env.DEV_MFA_SECRET),
      rateLimitDisabled: process.env.DISABLE_RATE_LIMIT === 'true',
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
      uploadsDirExists: fs.existsSync(path.join(BACKEND_ROOT, 'uploads')),
      frontendDistExists: fs.existsSync(path.join(FRONTEND_ROOT, 'dist', 'index.html')),
    },
  };
}

export async function runHealthChecks() {
  const checks = [];

  // 1. MongoDB Ping
  const dbStart = Date.now();
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.admin().ping();
      checks.push({
        name: 'MongoDB Database',
        status: 'PASS',
        latencyMs: Date.now() - dbStart,
        detail: `Connected to ${mongoose.connection.db.databaseName}`,
      });
    } else {
      checks.push({
        name: 'MongoDB Database',
        status: 'FAIL',
        latencyMs: Date.now() - dbStart,
        detail: 'Mongoose is not connected',
      });
    }
  } catch (err) {
    checks.push({
      name: 'MongoDB Database',
      status: 'FAIL',
      latencyMs: Date.now() - dbStart,
      detail: err.message,
    });
  }

  // 2. Disk Space Check
  const sys = await getSystemSnapshot(true);
  const diskOk = sys.disk.usagePercent < 90;
  checks.push({
    name: 'Disk Capacity',
    status: diskOk ? 'PASS' : 'WARN',
    detail: `${sys.disk.usagePercent}% used`,
  });

  // 3. Memory Check
  const memOk = sys.memory.usagePercent < 90;
  checks.push({
    name: 'System Memory',
    status: memOk ? 'PASS' : 'WARN',
    detail: `${sys.memory.usagePercent}% used`,
  });

  // 4. Frontend Build Bundle
  const distOk = fs.existsSync(path.join(FRONTEND_ROOT, 'dist', 'index.html'));
  checks.push({
    name: 'Frontend Production Build',
    status: distOk ? 'PASS' : 'WARN',
    detail: distOk ? 'dist/index.html present' : 'dist/index.html not built yet',
  });

  // 5. Docker Sandbox
  const docker = await getDockerInfo();
  checks.push({
    name: 'Docker Sandbox Engine',
    status: docker.available ? 'PASS' : 'INFO',
    detail: docker.available
      ? `${docker.runningCount} running / ${docker.stoppedCount} stopped`
      : 'Docker daemon unavailable on this host',
  });

  return {
    checkedAt: new Date().toISOString(),
    overallStatus: checks.some((c) => c.status === 'FAIL') ? 'DEGRADED' : 'HEALTHY',
    checks,
  };
}

export async function restartApplication() {
  const targetApp = process.env.DEV_PM2_APP_NAME || 'all';
  const pm2Res = await runAllowlistedCommand('pm2', ['restart', targetApp], { timeout: 15000 });
  if (!pm2Res.ok) {
    return {
      restarted: false,
      pm2Available: false,
      message: 'PM2 is not running on this host. Application restart is only available when managed by PM2.',
    };
  }
  return {
    restarted: true,
    pm2Available: true,
    target: targetApp,
    output: pm2Res.stdout,
  };
}

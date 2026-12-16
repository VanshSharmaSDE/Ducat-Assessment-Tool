import fs from 'fs';
import path from 'path';
import { runAllowlistedCommand } from '../utils/commandAllowlist.js';
import { PROJECT_ROOT, FRONTEND_ROOT, BACKEND_ROOT, DEV_BACKUPS_DIR } from '../utils/pathSecurity.js';

function readPackageVersion(dir) {
  try {
    const p = path.join(dir, 'package.json');
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8')).version || '1.0.0';
  } catch {
    // ignore
  }
  return '1.0.0';
}

export async function getDeploymentOverview() {
  const [branchRes, commitRes, dateRes, logRes, statusRes] = await Promise.all([
    runAllowlistedCommand('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: PROJECT_ROOT, timeout: 3000 }),
    runAllowlistedCommand('git', ['rev-parse', '--short', 'HEAD'], { cwd: PROJECT_ROOT, timeout: 3000 }),
    runAllowlistedCommand('git', ['log', '-1', '--format=%ci'], { cwd: PROJECT_ROOT, timeout: 3000 }),
    runAllowlistedCommand('git', ['log', '-n', '10', '--format=%h|%an|%ci|%s'], { cwd: PROJECT_ROOT, timeout: 3000 }),
    runAllowlistedCommand('git', ['status', '--short'], { cwd: PROJECT_ROOT, timeout: 3000 }),
  ]);

  const frontendDistPath = path.join(FRONTEND_ROOT, 'dist', 'index.html');
  const distStat = fs.existsSync(frontendDistPath) ? fs.statSync(frontendDistPath) : null;

  const commits = logRes.ok
    ? logRes.stdout
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const [hash, author, date, ...msgParts] = line.split('|');
          return { hash, author, date, message: msgParts.join('|') };
        })
    : [];

  // Deployment backups
  const snapshotsDir = path.join(DEV_BACKUPS_DIR, 'releases');
  let backups = [];
  if (fs.existsSync(snapshotsDir)) {
    backups = fs
      .readdirSync(snapshotsDir)
      .filter((n) => n.endsWith('.json'))
      .map((n) => {
        try {
          return JSON.parse(fs.readFileSync(path.join(snapshotsDir, n), 'utf8'));
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  return {
    version: readPackageVersion(BACKEND_ROOT),
    frontendVersion: readPackageVersion(FRONTEND_ROOT),
    deploymentDirectory: PROJECT_ROOT,
    gitAvailable: branchRes.ok,
    gitBranch: branchRes.ok ? branchRes.stdout.trim() : 'unavailable',
    gitCommit: commitRes.ok ? commitRes.stdout.trim() : 'unavailable',
    lastCommitDate: dateRes.ok ? dateRes.stdout.trim() : null,
    workingTreeChanges: statusRes.ok ? statusRes.stdout.trim().split('\n').filter(Boolean) : [],
    frontendBuild: {
      built: Boolean(distStat),
      lastBuiltAt: distStat ? distStat.mtime.toISOString() : null,
    },
    recentCommits: commits,
    releaseBackups: backups,
  };
}

export async function createReleaseBackup(label = 'manual-snapshot') {
  const snapshotsDir = path.join(DEV_BACKUPS_DIR, 'releases');
  if (!fs.existsSync(snapshotsDir)) {
    fs.mkdirSync(snapshotsDir, { recursive: true });
  }

  const id = `rel-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  const distDir = path.join(FRONTEND_ROOT, 'dist');
  const snapshotTarget = path.join(snapshotsDir, id);

  if (fs.existsSync(distDir)) {
    fs.cpSync(distDir, snapshotTarget, { recursive: true });
  } else {
    fs.mkdirSync(snapshotTarget, { recursive: true });
  }

  const commitRes = await runAllowlistedCommand('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: PROJECT_ROOT,
    timeout: 3000,
  });

  const meta = {
    id,
    label,
    commit: commitRes.ok ? commitRes.stdout.trim() : 'unknown',
    hasDistBundle: fs.existsSync(distDir),
    createdAt: new Date().toISOString(),
  };

  fs.writeFileSync(path.join(snapshotsDir, `${id}.json`), JSON.stringify(meta, null, 2), 'utf8');
  return meta;
}

export async function runFrontendValidationBuild() {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const res = await runAllowlistedCommand('npm', ['run', 'build'], {
    cwd: FRONTEND_ROOT,
    timeout: 120000,
  });
  return {
    success: res.ok,
    stdout: res.stdout,
    stderr: res.stderr,
    builtAt: new Date().toISOString(),
  };
}

export async function rollbackReleaseBackup(backupId) {
  if (!backupId || backupId.includes('..') || backupId.includes('/') || backupId.includes('\\')) {
    const err = new Error('Invalid release backup ID');
    err.statusCode = 400;
    throw err;
  }

  const snapshotsDir = path.join(DEV_BACKUPS_DIR, 'releases');
  const snapshotTarget = path.join(snapshotsDir, backupId);
  if (!fs.existsSync(snapshotTarget)) {
    const err = new Error('Release backup not found');
    err.statusCode = 404;
    throw err;
  }

  const distDir = path.join(FRONTEND_ROOT, 'dist');
  await createReleaseBackup('pre-rollback');
  if (fs.existsSync(distDir)) {
    fs.rmSync(distDir, { recursive: true, force: true });
  }
  fs.cpSync(snapshotTarget, distDir, { recursive: true });

  return {
    rolledBackTo: backupId,
    restoredAt: new Date().toISOString(),
  };
}

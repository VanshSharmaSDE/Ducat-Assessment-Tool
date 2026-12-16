import multer from 'multer';
import {
  devLoginSchema,
  devMfaVerifySchema,
  processActionSchema,
  fileWriteSchema,
  fileCreateSchema,
  fileRenameSchema,
  fileMoveSchema,
  fileRestoreSchema,
  maintenanceSchema,
  explorerFileEditSchema,
} from './developer.validators.js';
import {
  loginDeveloper,
  verifyDeveloperMfa,
  clearSessionCookies,
  getMfaConfig,
  setupDeveloperMfa,
  confirmDeveloperMfa,
  disableDeveloperMfa,
} from './services/auth.service.js';
import {
  getDeveloperOverview,
  getTopProcesses,
  getDockerInfo,
} from './services/serverMonitor.service.js';
import { getSystemSnapshot } from './utils/systemInfo.js';
import {
  listProcesses,
  controlProcess,
  getProcessLogs,
} from './services/processManager.service.js';
import {
  listDirectory,
  readFileContent,
  writeFileContent,
  createEntry,
  renameEntry,
  moveEntry,
  deleteFileEntry,
  getDownloadableFilePath,
  saveUploadedFile,
  listFileBackups,
  restoreFileBackup,
} from './services/fileManager.service.js';
import {
  getAuthorizedLogSources,
  readLogs,
} from './services/logManager.service.js';
import {
  getApplicationStatus,
  getMaintenanceStatus,
  setMaintenanceStatus,
  runHealthChecks,
  restartApplication,
} from './services/applicationManager.service.js';
import { getDatabaseOverview } from './services/databaseMonitor.service.js';
import {
  getDeploymentOverview,
  createReleaseBackup,
  runFrontendValidationBuild,
  rollbackReleaseBackup,
} from './services/deploymentManager.service.js';
import {
  exploreReactApplication,
  getPreviewStatus,
  startPreviewServer,
  stopPreviewServer,
  readExplorerFile,
  writePreviewFile,
  getPreviewChanges,
  discardPreviewChange,
  validatePreviewBuild,
  deployPreviewChanges,
} from './services/appExplorer.service.js';
import { DeveloperAuditLog } from './models/DeveloperAuditLog.js';
import { DeveloperSetting } from './models/DeveloperSetting.js';
import { recordDeveloperAudit } from './utils/auditLogger.js';
import { MAX_UPLOAD_BYTES } from './utils/pathSecurity.js';

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

function handleErr(res, err) {
  const status = err.statusCode || 500;
  return res.status(status).json({
    success: false,
    message: err.message || 'Internal developer API error',
    errorCode: err.errorCode,
    buildOutput: err.buildOutput,
  });
}

// =========================================================================
// Auth & Security
// =========================================================================
export async function login(req, res) {
  try {
    const parsed = devLoginSchema.parse(req.body);
    const result = await loginDeveloper(parsed, req, res);
    return res.json({ success: true, data: result });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function verifyMfa(req, res) {
  try {
    const parsed = devMfaVerifySchema.parse(req.body);
    const result = await verifyDeveloperMfa(parsed, req, res);
    return res.json({ success: true, data: result });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function logout(req, res) {
  await recordDeveloperAudit({
    developerId: req.developer?.email || 'developer',
    operationType: 'DEV_LOGOUT',
    targetResource: '/api/developer/auth/logout',
    result: 'SUCCESS',
    req,
  });
  clearSessionCookies(res);
  return res.json({ success: true, message: 'Developer session terminated' });
}

export async function getSession(req, res) {
  try {
    const mfa = await getMfaConfig();
    return res.json({
      success: true,
      data: {
        developer: {
          ...req.developer,
          mfaEnabled: mfa.enabled,
          mfaSource: mfa.source,
        },
      },
    });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function setupMfa(req, res) {
  try {
    const data = await setupDeveloperMfa(req.developer.email);
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function confirmMfa(req, res) {
  try {
    const { code } = req.body;
    const data = await confirmDeveloperMfa(req.developer.email, code, req);
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function disableMfa(req, res) {
  try {
    const { code } = req.body;
    const data = await disableDeveloperMfa(req.developer.email, code, req);
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

// =========================================================================
// Overview & Server Telemetry
// =========================================================================
export async function overview(req, res) {
  try {
    const data = await getDeveloperOverview();
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function serverMetrics(req, res) {
  try {
    const [system, processes, docker] = await Promise.all([
      getSystemSnapshot(true),
      getTopProcesses(),
      getDockerInfo(),
    ]);
    return res.json({ success: true, data: { system, processes, docker } });
  } catch (err) {
    return handleErr(res, err);
  }
}

// =========================================================================
// Process Management
// =========================================================================
export async function processesList(req, res) {
  try {
    const data = await listProcesses();
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function processAction(req, res) {
  try {
    const { name, action } = processActionSchema.parse(req.body);
    const data = await controlProcess(name, action);
    const opMap = { start: 'PROCESS_START', stop: 'PROCESS_STOP', restart: 'PROCESS_RESTART' };
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: opMap[action],
      targetResource: name,
      result: 'SUCCESS',
      req,
    });
    return res.json({ success: true, data });
  } catch (err) {
    await recordDeveloperAudit({
      developerId: req.developer?.email || 'developer',
      operationType: 'PROCESS_RESTART',
      targetResource: req.body?.name || '',
      result: 'FAILURE',
      req,
      metadata: { error: err.message },
    });
    return handleErr(res, err);
  }
}

export async function processLogs(req, res) {
  try {
    const { name } = req.params;
    const data = await getProcessLogs(name, req.query.lines);
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

// =========================================================================
// File Manager
// =========================================================================
export async function filesList(req, res) {
  try {
    const data = listDirectory(req.query.path || '');
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function fileRead(req, res) {
  try {
    const data = readFileContent(req.query.path);
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function fileWrite(req, res) {
  try {
    const parsed = fileWriteSchema.parse(req.body);
    const data = writeFileContent(parsed);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'FILE_WRITE',
      targetResource: data.path,
      result: 'SUCCESS',
      req,
      metadata: { sizeBytes: data.sizeBytes, backupId: data.backup?.backupId },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function fileCreate(req, res) {
  try {
    const parsed = fileCreateSchema.parse(req.body);
    const data = createEntry(parsed);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'FILE_CREATE',
      targetResource: data.path,
      result: 'SUCCESS',
      req,
      metadata: { type: data.type },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function fileRename(req, res) {
  try {
    const parsed = fileRenameSchema.parse(req.body);
    const data = renameEntry(parsed);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'FILE_RENAME',
      targetResource: `${data.oldPath} -> ${data.newPath}`,
      result: 'SUCCESS',
      req,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function fileMove(req, res) {
  try {
    const parsed = fileMoveSchema.parse(req.body);
    const data = moveEntry(parsed);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'FILE_MOVE',
      targetResource: `${data.oldPath} -> ${data.newPath}`,
      result: 'SUCCESS',
      req,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function fileDelete(req, res) {
  try {
    const targetPath = req.body?.path || req.query?.path;
    const data = deleteFileEntry(targetPath);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'FILE_DELETE',
      targetResource: data.deletedPath,
      result: 'SUCCESS',
      req,
      metadata: { backupId: data.backup?.backupId },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function fileDownload(req, res) {
  try {
    const { absolutePath, relativePath, fileName } = getDownloadableFilePath(req.query.path);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'FILE_DOWNLOAD',
      targetResource: relativePath,
      result: 'SUCCESS',
      req,
    });
    return res.download(absolutePath, fileName);
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function fileUpload(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file provided' });
    }
    const targetDir = req.body?.targetDir || '';
    const data = saveUploadedFile(targetDir, req.file.originalname, req.file.buffer);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'FILE_UPLOAD',
      targetResource: data.path,
      result: 'SUCCESS',
      req,
      metadata: { sizeBytes: data.sizeBytes },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function fileBackupsList(req, res) {
  try {
    const data = listFileBackups(req.query.path || null);
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function fileBackupRestore(req, res) {
  try {
    const { backupId } = fileRestoreSchema.parse(req.body);
    const data = restoreFileBackup(backupId);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'FILE_BACKUP_RESTORE',
      targetResource: data.restoredPath,
      result: 'SUCCESS',
      req,
      metadata: { backupId },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

// =========================================================================
// Logs (Query + Real-time SSE Stream)
// =========================================================================
export async function logsSources(req, res) {
  try {
    const sources = getAuthorizedLogSources();
    const docker = await getDockerInfo();
    const dockerSources = (docker.containers || []).map((c) => ({
      id: `docker:${c.name}`,
      label: `Docker: ${c.name}`,
      path: `container://${c.name}`,
      available: true,
    }));
    return res.json({ success: true, data: [...sources, ...dockerSources] });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function logsFetch(req, res) {
  try {
    const { sourceId, level, search, limit } = req.query;
    const data = await readLogs({ sourceId, level, search, limit });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function logsStream(req, res) {
  const { sourceId = 'app-combined', level = 'all', search = '' } = req.query;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let lastCount = 0;
  const push = async () => {
    try {
      const data = await readLogs({ sourceId, level, search, limit: 150 });
      const entries = data.entries || [];
      if (entries.length !== lastCount) {
        lastCount = entries.length;
        res.write(`data: ${JSON.stringify({ available: data.available, entries })}\n\n`);
      } else {
        res.write(`: heartbeat\n\n`);
      }
    } catch {
      res.write(`: error\n\n`);
    }
  };

  await push();
  const interval = setInterval(push, 2000);

  req.on('close', () => {
    clearInterval(interval);
    res.end();
  });
}

// =========================================================================
// Application Management
// =========================================================================
export async function applicationStatus(req, res) {
  try {
    const data = await getApplicationStatus();
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function maintenancePublicStatus(req, res) {
  try {
    const data = await getMaintenanceStatus();
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function toggleMaintenance(req, res) {
  try {
    const parsed = maintenanceSchema.parse(req.body);
    const data = await setMaintenanceStatus(parsed, req.developer.email);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'MAINTENANCE_TOGGLE',
      targetResource: 'maintenance_mode',
      result: 'SUCCESS',
      req,
      metadata: { enabled: data.enabled },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function healthCheck(req, res) {
  try {
    const data = await runHealthChecks();
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'HEALTH_CHECK',
      targetResource: 'system',
      result: 'SUCCESS',
      req,
      metadata: { overallStatus: data.overallStatus },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function appRestart(req, res) {
  try {
    const data = await restartApplication();
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'APP_RESTART',
      targetResource: data.target || 'pm2',
      result: data.restarted ? 'SUCCESS' : 'FAILURE',
      req,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

// =========================================================================
// Database Monitoring (Read-Only)
// =========================================================================
export async function databaseOverview(req, res) {
  try {
    const data = await getDatabaseOverview();
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

// =========================================================================
// Deployment Management
// =========================================================================
export async function deploymentsOverview(req, res) {
  try {
    const data = await getDeploymentOverview();
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function deploymentBackup(req, res) {
  try {
    const data = await createReleaseBackup(req.body?.label || 'manual-snapshot');
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'DEPLOYMENT_BACKUP',
      targetResource: data.id,
      result: 'SUCCESS',
      req,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function deploymentValidateBuild(req, res) {
  try {
    const data = await runFrontendValidationBuild();
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'DEPLOYMENT_BUILD',
      targetResource: 'frontend',
      result: data.success ? 'SUCCESS' : 'FAILURE',
      req,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function deploymentRollback(req, res) {
  try {
    const data = await rollbackReleaseBackup(req.body?.backupId);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'DEPLOYMENT_ROLLBACK',
      targetResource: req.body?.backupId,
      result: 'SUCCESS',
      req,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

// =========================================================================
// Application Explorer & Isolated Live Preview
// =========================================================================
export async function explorerStructure(req, res) {
  try {
    const data = exploreReactApplication();
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function explorerPreviewStatus(req, res) {
  try {
    return res.json({ success: true, data: getPreviewStatus() });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function explorerPreviewStart(req, res) {
  try {
    const data = await startPreviewServer();
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'PREVIEW_SERVER_START',
      targetResource: `127.0.0.1:${data.port}`,
      result: 'SUCCESS',
      req,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function explorerPreviewStop(req, res) {
  try {
    const data = stopPreviewServer();
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'PREVIEW_SERVER_STOP',
      targetResource: `127.0.0.1:${data.port}`,
      result: 'SUCCESS',
      req,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function explorerReadFile(req, res) {
  try {
    const data = readExplorerFile(req.query.path);
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function explorerWritePreviewFile(req, res) {
  try {
    const parsed = explorerFileEditSchema.parse(req.body);
    const data = writePreviewFile(parsed.path, parsed.content);
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'PREVIEW_FILE_EDIT',
      targetResource: data.path,
      result: 'SUCCESS',
      req,
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function explorerChanges(req, res) {
  try {
    const data = getPreviewChanges();
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function explorerDiscard(req, res) {
  try {
    const data = discardPreviewChange(req.body?.path);
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function explorerValidateBuild(req, res) {
  try {
    const data = await validatePreviewBuild();
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function explorerDeploy(req, res) {
  try {
    const data = await deployPreviewChanges();
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'DEPLOYMENT_DEPLOY',
      targetResource: `${data.deployedCount} file(s)`,
      result: data.productionBuildSuccess ? 'SUCCESS' : 'FAILURE',
      req,
      metadata: { deployedFiles: data.deployedFiles },
    });
    return res.json({ success: true, data });
  } catch (err) {
    return handleErr(res, err);
  }
}

// =========================================================================
// Security, Audit Logs & Developer Settings
// =========================================================================
export async function auditLogsList(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(10, parseInt(req.query.limit || '30', 10)));
    const { operationType, result, search } = req.query;

    const filter = {};
    if (operationType && operationType !== 'ALL') filter.operationType = operationType;
    if (result && result !== 'ALL') filter.result = result;
    if (search) {
      filter.$or = [
        { targetResource: { $regex: search, $options: 'i' } },
        { developerId: { $regex: search, $options: 'i' } },
        { operationType: { $regex: search, $options: 'i' } },
      ];
    }

    const [logs, total] = await Promise.all([
      DeveloperAuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      DeveloperAuditLog.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: {
        logs,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function getDevSettings(req, res) {
  try {
    const doc = await DeveloperSetting.findOne({ key: 'dev_preferences' }).lean();
    return res.json({
      success: true,
      data: doc?.value || {
        defaultRefreshIntervalMs: 15000,
        logBufferLimit: 200,
        autoStreamLogs: true,
      },
    });
  } catch (err) {
    return handleErr(res, err);
  }
}

export async function updateDevSettings(req, res) {
  try {
    const value = {
      defaultRefreshIntervalMs: Number(req.body?.defaultRefreshIntervalMs || 15000),
      logBufferLimit: Number(req.body?.logBufferLimit || 200),
      autoStreamLogs: Boolean(req.body?.autoStreamLogs ?? true),
    };
    await DeveloperSetting.findOneAndUpdate(
      { key: 'dev_preferences' },
      { value, updatedBy: req.developer.email },
      { upsert: true }
    );
    await recordDeveloperAudit({
      developerId: req.developer.email,
      operationType: 'SECURITY_SETTING_CHANGE',
      targetResource: 'dev_preferences',
      result: 'SUCCESS',
      req,
      metadata: value,
    });
    return res.json({ success: true, data: value });
  } catch (err) {
    return handleErr(res, err);
  }
}

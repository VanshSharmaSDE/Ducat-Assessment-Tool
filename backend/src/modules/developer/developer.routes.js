import { Router } from 'express';
import {
  requireDeveloperAuth,
  devAuthLimiter,
  devSensitiveLimiter,
} from './developer.middleware.js';
import * as ctrl from './developer.controller.js';

const router = Router();

// Public Developer Auth Endpoints (rate-limited, no public registration)
router.post('/auth/login', devAuthLimiter, ctrl.login);
router.post('/auth/mfa/verify', devAuthLimiter, ctrl.verifyMfa);
router.get('/application/maintenance-status', ctrl.maintenancePublicStatus);

// All routes below strictly require Developer HTTP-only session + MFA + CSRF
router.use(requireDeveloperAuth);
router.use(devSensitiveLimiter);

// Session & MFA Management
router.get('/auth/session', ctrl.getSession);
router.post('/auth/logout', ctrl.logout);
router.post('/auth/mfa/setup', ctrl.setupMfa);
router.post('/auth/mfa/confirm', ctrl.confirmMfa);
router.post('/auth/mfa/disable', ctrl.disableMfa);

// Overview & Server Telemetry
router.get('/overview', ctrl.overview);
router.get('/server', ctrl.serverMetrics);

// Process Management
router.get('/processes', ctrl.processesList);
router.post('/processes/action', ctrl.processAction);
router.get('/processes/:name/logs', ctrl.processLogs);

// Secure File Manager
router.get('/files/list', ctrl.filesList);
router.get('/files/read', ctrl.fileRead);
router.put('/files/write', ctrl.fileWrite);
router.post('/files/create', ctrl.fileCreate);
router.post('/files/rename', ctrl.fileRename);
router.post('/files/move', ctrl.fileMove);
router.delete('/files/delete', ctrl.fileDelete);
router.get('/files/download', ctrl.fileDownload);
router.post('/files/upload', ctrl.uploadMiddleware.single('file'), ctrl.fileUpload);
router.get('/files/backups', ctrl.fileBackupsList);
router.post('/files/backups/restore', ctrl.fileBackupRestore);

// Live Server Logs (Tail + SSE)
router.get('/logs/sources', ctrl.logsSources);
router.get('/logs', ctrl.logsFetch);
router.get('/logs/stream', ctrl.logsStream);

// Application Management
router.get('/application', ctrl.applicationStatus);
router.post('/application/maintenance', ctrl.toggleMaintenance);
router.post('/application/health-check', ctrl.healthCheck);
router.post('/application/restart', ctrl.appRestart);

// Database Monitoring (Read-Only)
router.get('/database', ctrl.databaseOverview);

// Deployment Management
router.get('/deployments', ctrl.deploymentsOverview);
router.post('/deployments/backup', ctrl.deploymentBackup);
router.post('/deployments/validate-build', ctrl.deploymentValidateBuild);
router.post('/deployments/rollback', ctrl.deploymentRollback);

// Application Explorer & Isolated Live Preview
router.get('/explorer/structure', ctrl.explorerStructure);
router.get('/explorer/preview/status', ctrl.explorerPreviewStatus);
router.post('/explorer/preview/start', ctrl.explorerPreviewStart);
router.post('/explorer/preview/stop', ctrl.explorerPreviewStop);
router.get('/explorer/file', ctrl.explorerReadFile);
router.put('/explorer/file', ctrl.explorerWritePreviewFile);
router.get('/explorer/changes', ctrl.explorerChanges);
router.post('/explorer/discard', ctrl.explorerDiscard);
router.post('/explorer/validate-build', ctrl.explorerValidateBuild);
router.post('/explorer/deploy', ctrl.explorerDeploy);

// Security, Audit Logs & Developer Settings
router.get('/audit-logs', ctrl.auditLogsList);
router.get('/settings', ctrl.getDevSettings);
router.put('/settings', ctrl.updateDevSettings);

export default router;

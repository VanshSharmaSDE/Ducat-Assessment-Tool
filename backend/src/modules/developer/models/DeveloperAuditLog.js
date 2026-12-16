import mongoose from 'mongoose';

const developerAuditLogSchema = new mongoose.Schema(
  {
    developerId: {
      type: String,
      required: true,
      index: true,
    },
    operationType: {
      type: String,
      required: true,
      index: true,
      enum: [
        'DEV_LOGIN_SUCCESS',
        'DEV_LOGIN_FAILED',
        'DEV_MFA_SUCCESS',
        'DEV_MFA_FAILED',
        'DEV_LOGOUT',
        'FILE_READ',
        'FILE_WRITE',
        'FILE_CREATE',
        'FILE_DELETE',
        'FILE_RENAME',
        'FILE_MOVE',
        'FILE_UPLOAD',
        'FILE_DOWNLOAD',
        'FILE_BACKUP_RESTORE',
        'PROCESS_START',
        'PROCESS_STOP',
        'PROCESS_RESTART',
        'APP_RESTART',
        'MAINTENANCE_TOGGLE',
        'HEALTH_CHECK',
        'DEPLOYMENT_BUILD',
        'DEPLOYMENT_BACKUP',
        'DEPLOYMENT_DEPLOY',
        'DEPLOYMENT_ROLLBACK',
        'PREVIEW_SERVER_START',
        'PREVIEW_SERVER_STOP',
        'PREVIEW_FILE_EDIT',
        'SECURITY_SETTING_CHANGE',
      ],
    },
    targetResource: {
      type: String,
      default: '',
    },
    result: {
      type: String,
      required: true,
      enum: ['SUCCESS', 'FAILURE', 'DENIED'],
      index: true,
    },
    ipAddress: {
      type: String,
      default: 'unknown',
    },
    userAgent: {
      type: String,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'developer_audit_logs',
  }
);

developerAuditLogSchema.index({ createdAt: -1 });

// Enforce append-only semantics from application layer
developerAuditLogSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete'], function () {
  throw new Error('Developer audit logs are append-only and cannot be modified or deleted.');
});

export const DeveloperAuditLog = mongoose.model('DeveloperAuditLog', developerAuditLogSchema);

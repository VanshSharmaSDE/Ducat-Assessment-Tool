import { DeveloperAuditLog } from '../models/DeveloperAuditLog.js';
import { logger } from '../../../utils/logger.js';

export async function recordDeveloperAudit({
  developerId = 'developer',
  operationType,
  targetResource = '',
  result = 'SUCCESS',
  req = null,
  metadata = {},
}) {
  try {
    const ipAddress =
      req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
      req?.ip ||
      req?.socket?.remoteAddress ||
      'unknown';
    const userAgent = req?.headers?.['user-agent'] || '';

    await DeveloperAuditLog.create({
      developerId,
      operationType,
      targetResource: String(targetResource || '').slice(0, 500),
      result,
      ipAddress,
      userAgent: String(userAgent).slice(0, 300),
      metadata,
    });
  } catch (err) {
    logger.error(`[DevAudit] Failed to write audit log (${operationType}): ${err.message}`);
  }
}

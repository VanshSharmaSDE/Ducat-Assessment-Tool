import { z } from 'zod';

export const devLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const devMfaVerifySchema = z.object({
  challengeToken: z.string().min(10),
  code: z.string().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
});

export const processActionSchema = z.object({
  name: z.string().min(1).max(80).regex(/^[a-zA-Z0-9._-]+$/),
  action: z.enum(['start', 'stop', 'restart']),
});

export const fileWriteSchema = z.object({
  path: z.string().min(1),
  content: z.string(),
  confirmConfigChange: z.boolean().optional(),
});

export const fileCreateSchema = z.object({
  parentPath: z.string().default(''),
  name: z.string().min(1).max(120).refine((v) => !v.includes('/') && !v.includes('\\') && v !== '..' && v !== '.', {
    message: 'Invalid file or folder name',
  }),
  type: z.enum(['file', 'directory']),
  content: z.string().optional(),
});

export const fileRenameSchema = z.object({
  path: z.string().min(1),
  newName: z.string().min(1).max(120).refine((v) => !v.includes('/') && !v.includes('\\') && v !== '..' && v !== '.', {
    message: 'Invalid new name',
  }),
});

export const fileMoveSchema = z.object({
  sourcePath: z.string().min(1),
  targetDir: z.string().default(''),
});

export const fileRestoreSchema = z.object({
  backupId: z.string().min(1),
});

export const maintenanceSchema = z.object({
  enabled: z.boolean(),
  message: z.string().max(300).optional(),
});

export const explorerFileEditSchema = z.object({
  path: z.string().min(1),
  content: z.string(),
});

export const explorerPreviewContextSchema = z.object({
  route: z.string().min(1),
  role: z.enum(['PUBLIC', 'USER', 'FACULTY', 'ADMIN', 'DEVELOPER']),
});

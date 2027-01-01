import { Router } from 'express';
import { authenticateUser, requireAdmin } from '../middleware/auth.js';
import { Exam } from '../models/Exam.js';
import { Question } from '../models/Question.js';
import { TestCase } from '../models/TestCase.js';
import { Technology } from '../models/Technology.js';
import { Batch } from '../models/Batch.js';
import { Organization } from '../models/Organization.js';
import { User } from '../models/User.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { Submission } from '../models/Submission.js';
import { SubmissionResult } from '../models/SubmissionResult.js';
import { ExecutionJob } from '../models/ExecutionJob.js';
import { McpToken } from '../models/McpToken.js';
import { logger } from '../utils/logger.js';

const router = Router();

// Strictly ADMIN only
router.use(authenticateUser, requireAdmin);

async function purgeResults() {
  const [attempts, submissions, results, jobs] = await Promise.all([
    ExamAttempt.deleteMany({}),
    Submission.deleteMany({}),
    SubmissionResult.deleteMany({}),
    ExecutionJob.deleteMany({}),
  ]);
  return {
    examAttempts: attempts.deletedCount || 0,
    submissions: submissions.deletedCount || 0,
    submissionResults: results.deletedCount || 0,
    executionJobs: jobs.deletedCount || 0,
  };
}

const PURGE_HANDLERS = {
  exams: async () => {
    const related = await purgeResults();
    const exams = await Exam.deleteMany({});
    return { exams: exams.deletedCount || 0, ...related };
  },
  questions: async () => {
    const [testCases, questions] = await Promise.all([
      TestCase.deleteMany({}),
      Question.deleteMany({}),
    ]);
    return { questions: questions.deletedCount || 0, testCases: testCases.deletedCount || 0 };
  },
  technologies: async () => {
    const techs = await Technology.deleteMany({});
    return { technologies: techs.deletedCount || 0 };
  },
  batches: async () => {
    const batches = await Batch.deleteMany({});
    return { batches: batches.deletedCount || 0 };
  },
  organizations: async () => {
    const orgs = await Organization.deleteMany({});
    return { organizations: orgs.deletedCount || 0 };
  },
  students: async () => {
    const studentIds = await User.find({ role: 'USER' }).distinct('_id');
    const [attempts, submissions, results, users] = await Promise.all([
      ExamAttempt.deleteMany({ userId: { $in: studentIds } }),
      Submission.deleteMany({ userId: { $in: studentIds } }),
      SubmissionResult.deleteMany({}),
      User.deleteMany({ role: 'USER' }),
    ]);
    return {
      students: users.deletedCount || 0,
      examAttempts: attempts.deletedCount || 0,
      submissions: submissions.deletedCount || 0,
      submissionResults: results.deletedCount || 0,
    };
  },
  faculty: async () => {
    const facultyIds = await User.find({ role: 'FACULTY' }).distinct('_id');
    const [mcpTokens, users] = await Promise.all([
      McpToken.deleteMany({ userId: { $in: facultyIds } }),
      User.deleteMany({ role: 'FACULTY' }),
    ]);
    return { faculty: users.deletedCount || 0, mcpTokens: mcpTokens.deletedCount || 0 };
  },
  results: async () => purgeResults(),
  all: async () => {
    const [
      related,
      exams,
      testCases,
      questions,
      technologies,
      batches,
      organizations,
      mcpTokens,
      nonAdmins,
    ] = await Promise.all([
      purgeResults(),
      Exam.deleteMany({}),
      TestCase.deleteMany({}),
      Question.deleteMany({}),
      Technology.deleteMany({}),
      Batch.deleteMany({}),
      Organization.deleteMany({}),
      McpToken.deleteMany({}),
      // Always preserve ADMIN accounts so the administrator is never locked out
      User.deleteMany({ role: { $in: ['USER', 'FACULTY'] } }),
    ]);
    return {
      ...related,
      exams: exams.deletedCount || 0,
      questions: questions.deletedCount || 0,
      testCases: testCases.deletedCount || 0,
      technologies: technologies.deletedCount || 0,
      batches: batches.deletedCount || 0,
      organizations: organizations.deletedCount || 0,
      mcpTokens: mcpTokens.deletedCount || 0,
      studentsAndFaculty: nonAdmins.deletedCount || 0,
    };
  },
};

// DELETE /api/admin/purge/:target
router.delete('/:target', async (req, res, next) => {
  try {
    const target = String(req.params.target || '').toLowerCase();
    const handler = PURGE_HANDLERS[target];
    if (!handler) {
      return res.status(400).json({
        success: false,
        message: `Unknown purge target "${target}".`,
      });
    }

    // Backend double-confirmation gate
    const { confirmStep, confirmText } = req.body || {};
    if (confirmStep !== 2 || String(confirmText || '').trim().toUpperCase() !== 'DELETE') {
      return res.status(400).json({
        success: false,
        message: 'Double confirmation required: pass confirmStep: 2 and confirmText: "DELETE".',
      });
    }

    const deleted = await handler();
    logger.warn(
      `[ADMIN PURGE] admin=${req.user.email || req.user.adminId || req.user._id} target=${target} deleted=${JSON.stringify(deleted)}`
    );

    res.status(200).json({
      success: true,
      message: `Successfully deleted all ${target === 'all' ? 'platform data (Admin accounts preserved)' : target}.`,
      data: { target, deleted },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

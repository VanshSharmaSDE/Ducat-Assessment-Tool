import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { config } from '../config/index.js';
import { Exam } from '../models/Exam.js';
import { Question } from '../models/Question.js';
import { TestCase } from '../models/TestCase.js';
import { Batch } from '../models/Batch.js';
import { Technology } from '../models/Technology.js';
import { User } from '../models/User.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { Submission } from '../models/Submission.js';
import { SUPPORTED_LANGUAGES, DEFAULT_STARTER_CODE } from '../utils/starterCode.js';
import { logger } from '../utils/logger.js';

function getFacultyBaseUrl() {
  const url = config.facultyUrl || 'https://faculty.skillcodex.tech';
  if (config.env === 'production' && /localhost|127\.0\.0\.1/.test(url)) {
    return 'https://faculty.skillcodex.tech';
  }
  return url.replace(/\/$/, '');
}

function getStudentBaseUrl() {
  const url = config.studentUrl || config.clientUrl || 'https://skillcodex.tech';
  if (config.env === 'production' && /localhost|127\.0\.0\.1/.test(url)) {
    return 'https://skillcodex.tech';
  }
  return url.replace(/\/$/, '');
}

function jsonResult(data) {
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
  };
}

function errorResult(message) {
  return {
    isError: true,
    content: [{ type: 'text', text: message }],
  };
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function auditLog(facultyUser, toolName, details = '') {
  logger.info(
    `[MCP AUDIT] faculty=${facultyUser.email || facultyUser.facultyId || facultyUser._id} tool=${toolName} ${details}`
  );
}

function requireConfirm(actionLabel, impactMessage) {
  return errorResult(
    `CONFIRMATION REQUIRED for ${actionLabel}. ${impactMessage} Please ask the faculty user to explicitly confirm first, then call this tool again with confirm: true.`
  );
}

/**
 * Builds a Faculty-scoped MCP server instance with full CRUD, lifecycle,
 * analytics, and retake tools — protected by strict ownership checks,
 * audit logging, and confirm: true gates on crucial/destructive operations.
 */
export function createFacultyMcpServer(facultyUser) {
  const server = new McpServer({
    name: 'codeassess-faculty-mcp',
    version: '2.0.0',
  });

  const facultyUrl = getFacultyBaseUrl();
  const studentUrl = getStudentBaseUrl();
  const fid = facultyUser._id;
  const org = facultyUser.organization || '';

  const batchOwnershipQuery = (extra = {}) => ({
    $or: [{ createdBy: fid }, { assignedFaculties: fid }],
    ...extra,
  });

  const studentOwnershipQuery = (extra = {}) => ({
    role: 'USER',
    $or: [{ createdBy: fid }, { assignedFaculties: fid }],
    ...extra,
  });

  const techScopeQuery = (extra = {}) => ({
    ...(org ? { organization: org } : { createdBy: fid }),
    ...extra,
  });

  // =========================================================================
  // 1. PROFILE & ANALYTICS
  // =========================================================================
  server.tool(
    'get_my_profile',
    'Get the authenticated faculty member profile, organization, portal URLs, and security settings.',
    {},
    async () =>
      jsonResult({
        id: String(fid),
        name: facultyUser.name,
        email: facultyUser.email || null,
        facultyId: facultyUser.facultyId || null,
        role: facultyUser.role,
        organization: org,
        technology: facultyUser.technology || '',
        technologies: facultyUser.technologies || [],
        restrictStudentLaptopOnly: Boolean(facultyUser.restrictStudentLaptopOnly),
        portalUrls: {
          facultyPortal: facultyUrl,
          studentPortal: studentUrl,
        },
      })
  );

  server.tool(
    'get_my_dashboard_stats',
    'Get summary analytics for this faculty account (counts of exams, questions, students, batches, technologies, and attempts).',
    {},
    async () => {
      const [exams, questions, mcqQuestions, batches, technologies, students, myExamIds] =
        await Promise.all([
          Exam.countDocuments({ createdBy: fid }),
          Question.countDocuments({ createdBy: fid, type: 'CODING' }),
          Question.countDocuments({ createdBy: fid, type: 'MCQ' }),
          Batch.countDocuments(batchOwnershipQuery({ isActive: true })),
          Technology.countDocuments(techScopeQuery({ isActive: true })),
          User.countDocuments(studentOwnershipQuery({ isActive: true })),
          Exam.find({ createdBy: fid }).distinct('_id'),
        ]);

      const [totalAttempts, passedAttempts, terminatedAttempts] = await Promise.all([
        ExamAttempt.countDocuments({ examId: { $in: myExamIds } }),
        ExamAttempt.countDocuments({ examId: { $in: myExamIds }, resultStatus: 'PASS' }),
        ExamAttempt.countDocuments({ examId: { $in: myExamIds }, resultStatus: 'TERMINATED' }),
      ]);

      return jsonResult({
        exams,
        codingQuestions: questions,
        mcqQuestions,
        activeBatches: batches,
        activeTechnologies: technologies,
        activeStudents: students,
        totalAttempts,
        passedAttempts,
        terminatedAttempts,
      });
    }
  );

  // =========================================================================
  // 2. TECHNOLOGIES (FULL CRUD)
  // =========================================================================
  server.tool(
    'list_my_technologies',
    'List active technologies available in the faculty member organization.',
    {},
    async () => {
      const technologies = await Technology.find(techScopeQuery({ isActive: true }))
        .select('name organization description')
        .sort({ name: 1 })
        .lean();

      return jsonResult({
        count: technologies.length,
        technologies: technologies.map((t) => ({
          id: String(t._id),
          name: t.name,
          organization: t.organization,
          description: t.description,
        })),
      });
    }
  );

  server.tool(
    'create_technology',
    'Create a new Technology track in the faculty member organization so it can be linked to batches and exams.',
    {
      name: z.string().min(2).max(100),
      description: z.string().optional().default(''),
    },
    async ({ name, description }) => {
      const trimmedName = name.trim();
      if (!org) {
        return errorResult(
          'Your faculty account does not have an organization assigned. Ask an Admin to assign an organization first.'
        );
      }
      const existing = await Technology.findOne({
        name: { $regex: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i') },
        organization: org,
      }).lean();
      if (existing) {
        return jsonResult({
          id: String(existing._id),
          name: existing.name,
          organization: existing.organization,
          alreadyExisted: true,
        });
      }
      const tech = await Technology.create({
        name: trimmedName,
        organization: org,
        description: description || '',
        createdBy: fid,
        isActive: true,
      });
      auditLog(facultyUser, 'create_technology', `techId=${tech._id} name=${tech.name}`);
      return jsonResult({
        id: String(tech._id),
        name: tech.name,
        organization: tech.organization,
        alreadyExisted: false,
      });
    }
  );

  server.tool(
    'update_technology',
    'Update an existing technology created by this faculty member.',
    {
      technologyId: z.string().min(1),
      name: z.string().min(2).max(100).optional(),
      description: z.string().optional(),
      isActive: z.boolean().optional(),
    },
    async ({ technologyId, name, description, isActive }) => {
      const tech = await Technology.findOne({ _id: technologyId, createdBy: fid });
      if (!tech) {
        return errorResult('Technology not found or you do not have permission to edit it.');
      }
      if (name !== undefined) tech.name = name.trim();
      if (description !== undefined) tech.description = description;
      if (isActive !== undefined) tech.isActive = isActive;
      await tech.save();
      auditLog(facultyUser, 'update_technology', `techId=${tech._id}`);
      return jsonResult({
        id: String(tech._id),
        name: tech.name,
        description: tech.description,
        isActive: tech.isActive,
      });
    }
  );

  server.tool(
    'delete_technology',
    'CRUCIAL: Permanently delete a technology created by this faculty member. Requires confirm: true.',
    {
      technologyId: z.string().min(1),
      confirm: z.boolean().optional().default(false),
    },
    async ({ technologyId, confirm }) => {
      const tech = await Technology.findOne({ _id: technologyId, createdBy: fid });
      if (!tech) {
        return errorResult('Technology not found or you do not have permission to delete it.');
      }
      if (!confirm) {
        return requireConfirm(
          `deleting technology "${tech.name}"`,
          'Existing batches or exams referencing this technology may lose their track linkage.'
        );
      }
      await Technology.deleteOne({ _id: tech._id });
      auditLog(facultyUser, 'delete_technology', `techId=${tech._id} name=${tech.name}`);
      return jsonResult({ deleted: true, id: String(tech._id), name: tech.name });
    }
  );

  // =========================================================================
  // 3. BATCHES (FULL CRUD)
  // =========================================================================
  server.tool(
    'list_my_batches',
    'List active student batches created by or assigned to this faculty member.',
    {},
    async () => {
      const batches = await Batch.find(batchOwnershipQuery({ isActive: true }))
        .select('name description department technology organization')
        .sort({ name: 1 })
        .lean();

      return jsonResult({
        count: batches.length,
        batches: batches.map((b) => ({
          id: String(b._id),
          name: b.name,
          technology: b.technology,
          organization: b.organization,
          department: b.department,
          description: b.description,
        })),
      });
    }
  );

  server.tool(
    'create_batch',
    'Create a new student Batch under an existing Technology.',
    {
      name: z.string().min(2).max(100),
      technology: z.string().min(1),
      department: z.string().optional().default(''),
      description: z.string().optional().default(''),
    },
    async ({ name, technology, department, description }) => {
      const trimmedName = name.trim();
      const trimmedTech = technology.trim();
      const techDoc = await Technology.findOne(
        techScopeQuery({ isActive: true, name: trimmedTech })
      ).lean();
      if (!techDoc) {
        return errorResult(
          `Technology "${trimmedTech}" does not exist yet. Ask the user if you should create it first via create_technology.`
        );
      }
      const existing = await Batch.findOne({
        name: trimmedName,
        technology: techDoc.name,
        organization: org,
        createdBy: fid,
      }).lean();
      if (existing) {
        return jsonResult({
          id: String(existing._id),
          name: existing.name,
          technology: existing.technology,
          alreadyExisted: true,
        });
      }
      const batch = await Batch.create({
        name: trimmedName,
        technology: techDoc.name,
        organization: org,
        department,
        description,
        createdBy: fid,
        assignedFaculties: [fid],
        isActive: true,
      });
      auditLog(facultyUser, 'create_batch', `batchId=${batch._id} name=${batch.name}`);
      return jsonResult({
        id: String(batch._id),
        name: batch.name,
        technology: batch.technology,
        organization: batch.organization,
        alreadyExisted: false,
      });
    }
  );

  server.tool(
    'update_batch',
    'Update an existing batch created by this faculty member.',
    {
      batchId: z.string().min(1),
      name: z.string().min(2).max(100).optional(),
      technology: z.string().optional(),
      department: z.string().optional(),
      description: z.string().optional(),
      isActive: z.boolean().optional(),
    },
    async ({ batchId, name, technology, department, description, isActive }) => {
      const batch = await Batch.findOne({ _id: batchId, createdBy: fid });
      if (!batch) {
        return errorResult('Batch not found or you do not have permission to edit it.');
      }
      if (name !== undefined) batch.name = name.trim();
      if (technology !== undefined) batch.technology = technology.trim();
      if (department !== undefined) batch.department = department.trim();
      if (description !== undefined) batch.description = description;
      if (isActive !== undefined) batch.isActive = isActive;
      await batch.save();
      auditLog(facultyUser, 'update_batch', `batchId=${batch._id}`);
      return jsonResult({
        id: String(batch._id),
        name: batch.name,
        technology: batch.technology,
        isActive: batch.isActive,
      });
    }
  );

  server.tool(
    'delete_batch',
    'CRUCIAL: Permanently delete a batch created by this faculty member. Requires confirm: true.',
    {
      batchId: z.string().min(1),
      confirm: z.boolean().optional().default(false),
    },
    async ({ batchId, confirm }) => {
      const batch = await Batch.findOne({ _id: batchId, createdBy: fid });
      if (!batch) {
        return errorResult('Batch not found or you do not have permission to delete it.');
      }
      if (!confirm) {
        return requireConfirm(
          `deleting batch "${batch.name}"`,
          'Students or exams targeting this batch may be affected.'
        );
      }
      await Batch.deleteOne({ _id: batch._id });
      auditLog(facultyUser, 'delete_batch', `batchId=${batch._id} name=${batch.name}`);
      return jsonResult({ deleted: true, id: String(batch._id), name: batch.name });
    }
  );

  // =========================================================================
  // 4. STUDENTS / CANDIDATES (FULL CRUD)
  // =========================================================================
  server.tool(
    'list_my_students',
    'List students created by or assigned to this faculty member.',
    {
      search: z.string().optional(),
      batch: z.string().optional(),
      technology: z.string().optional(),
      limit: z.number().int().min(1).max(100).optional().default(30),
    },
    async ({ search, batch, technology, limit }) => {
      const filter = studentOwnershipQuery();
      if (batch) filter.batch = batch;
      if (technology) filter.technology = technology;
      if (search && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        filter.$and = [{ $or: [{ name: regex }, { email: regex }, { studentId: regex }] }];
      }
      const students = await User.find(filter)
        .select('name email studentId batch technology isActive createdAt')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      return jsonResult({
        count: students.length,
        students: students.map((s) => ({
          id: String(s._id),
          name: s.name,
          email: s.email || null,
          studentId: s.studentId || null,
          batch: s.batch || '',
          technology: s.technology || '',
          isActive: s.isActive,
        })),
      });
    }
  );

  server.tool(
    'create_student',
    'Create a new Student account under this faculty member.',
    {
      name: z.string().min(2).max(100),
      studentId: z.string().min(2).max(50).describe('Unique Student ID / Roll Number'),
      email: z.string().email().optional(),
      password: z.string().min(6).default('Student@123'),
      batch: z.string().optional().default(''),
      technology: z.string().optional().default(''),
      phone: z.string().optional().default(''),
    },
    async ({ name, studentId, email, password, batch, technology, phone }) => {
      const trimmedStudentId = studentId.trim();
      const dupQuery = [{ studentId: trimmedStudentId }];
      if (email) dupQuery.push({ email: email.toLowerCase().trim() });
      const existing = await User.findOne({ $or: dupQuery }).lean();
      if (existing) {
        return errorResult('A user with this Student ID or email already exists.');
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const student = await User.create({
        name: name.trim(),
        studentId: trimmedStudentId,
        rollNumber: trimmedStudentId,
        email: email ? email.toLowerCase().trim() : undefined,
        passwordHash,
        plainPassword: password,
        role: 'USER',
        batch: batch.trim(),
        technology: technology.trim() || facultyUser.technology || '',
        organization: org,
        phone: phone.trim(),
        createdBy: fid,
        assignedFaculties: [fid],
        isActive: true,
        isVerified: true,
      });
      auditLog(facultyUser, 'create_student', `studentId=${student._id} roll=${trimmedStudentId}`);
      return jsonResult({
        id: String(student._id),
        name: student.name,
        studentId: student.studentId,
        email: student.email || null,
        batch: student.batch,
        technology: student.technology,
        loginUrl: `${studentUrl}/login`,
      });
    }
  );

  server.tool(
    'update_student',
    'Update a student account owned by this faculty member (name, batch, technology, phone, or reset password).',
    {
      studentId: z.string().min(1).describe('MongoDB _id of the student'),
      name: z.string().min(2).max(100).optional(),
      batch: z.string().optional(),
      technology: z.string().optional(),
      phone: z.string().optional(),
      newPassword: z.string().min(6).optional(),
    },
    async ({ studentId, name, batch, technology, phone, newPassword }) => {
      const student = await User.findOne(studentOwnershipQuery({ _id: studentId }));
      if (!student) {
        return errorResult('Student not found or not assigned to your account.');
      }
      if (name !== undefined) student.name = name.trim();
      if (batch !== undefined) student.batch = batch.trim();
      if (technology !== undefined) student.technology = technology.trim();
      if (phone !== undefined) student.phone = phone.trim();
      if (newPassword) {
        student.passwordHash = await bcrypt.hash(newPassword, 10);
        student.plainPassword = newPassword;
      }
      await student.save();
      auditLog(facultyUser, 'update_student', `studentId=${student._id}`);
      return jsonResult({
        id: String(student._id),
        name: student.name,
        batch: student.batch,
        technology: student.technology,
        passwordReset: Boolean(newPassword),
      });
    }
  );

  server.tool(
    'toggle_student_status',
    'CRUCIAL: Activate or deactivate a student account. Requires confirm: true.',
    {
      studentId: z.string().min(1).describe('MongoDB _id of the student'),
      isActive: z.boolean(),
      confirm: z.boolean().optional().default(false),
    },
    async ({ studentId, isActive, confirm }) => {
      const student = await User.findOne(studentOwnershipQuery({ _id: studentId }));
      if (!student) {
        return errorResult('Student not found or not assigned to your account.');
      }
      if (!confirm) {
        return requireConfirm(
          `${isActive ? 'activating' : 'deactivating'} student "${student.name}"`,
          isActive
            ? 'The student will regain access to the Student Portal.'
            : 'The student will immediately be blocked from logging in and taking exams.'
        );
      }
      student.isActive = isActive;
      await student.save();
      auditLog(facultyUser, 'toggle_student_status', `studentId=${student._id} isActive=${isActive}`);
      return jsonResult({ id: String(student._id), name: student.name, isActive: student.isActive });
    }
  );

  server.tool(
    'delete_student',
    'CRUCIAL: Permanently delete a student account created by this faculty member. Requires confirm: true.',
    {
      studentId: z.string().min(1).describe('MongoDB _id of the student'),
      confirm: z.boolean().optional().default(false),
    },
    async ({ studentId, confirm }) => {
      const student = await User.findOne({ _id: studentId, role: 'USER', createdBy: fid });
      if (!student) {
        return errorResult('Student not found or you do not own this student record.');
      }
      if (!confirm) {
        return requireConfirm(
          `permanently deleting student "${student.name}"`,
          'This removes the student account and cannot be undone.'
        );
      }
      await User.deleteOne({ _id: student._id });
      auditLog(facultyUser, 'delete_student', `studentId=${student._id} name=${student.name}`);
      return jsonResult({ deleted: true, id: String(student._id), name: student.name });
    }
  );

  // =========================================================================
  // 5. QUESTION BANKS (FULL CRUD)
  // =========================================================================
  server.tool(
    'list_my_questions',
    'Search existing CODING or MCQ questions created by this faculty member.',
    {
      type: z.enum(['CODING', 'MCQ']).optional(),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
      search: z.string().optional(),
      limit: z.number().int().min(1).max(50).optional().default(20),
    },
    async ({ type, difficulty, search, limit }) => {
      const filter = { createdBy: fid };
      if (type) filter.type = type;
      if (difficulty) filter.difficulty = difficulty;
      if (search && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        filter.$or = [{ title: regex }, { description: regex }];
      }
      const questions = await Question.find(filter)
        .select('title type difficulty marks createdAt')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      return jsonResult({
        count: questions.length,
        questions: questions.map((q) => ({
          id: String(q._id),
          title: q.title,
          type: q.type,
          difficulty: q.difficulty,
          marks: q.marks,
          editUrl:
            q.type === 'MCQ'
              ? `${facultyUrl}/faculty/mcq-questions/${q._id}/edit`
              : `${facultyUrl}/faculty/questions/${q._id}/edit`,
        })),
      });
    }
  );

  server.tool(
    'get_question_details',
    'Get full details of a Coding or MCQ question owned by this faculty member (including test cases for coding questions).',
    { questionId: z.string().min(1) },
    async ({ questionId }) => {
      const q = await Question.findOne({ _id: questionId, createdBy: fid }).lean();
      if (!q) {
        return errorResult('Question not found or does not belong to your account.');
      }
      let testCases = [];
      if (q.type === 'CODING') {
        testCases = await TestCase.find({ questionId: q._id }).sort({ order: 1 }).lean();
      }
      return jsonResult({
        id: String(q._id),
        ...q,
        testCases,
      });
    }
  );

  server.tool(
    'create_mcq_question',
    'Create a new Multiple Choice Question (MCQ) in the faculty question bank.',
    {
      title: z.string().min(2),
      description: z.string().min(5),
      options: z.array(z.string().min(1)).min(2).max(6),
      correctAnswer: z.number().int().min(0),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
      marks: z.number().min(1).default(2),
      explanation: z.string().optional().default(''),
    },
    async ({ title, description, options, correctAnswer, difficulty, marks, explanation }) => {
      if (correctAnswer >= options.length) {
        return errorResult(
          `Invalid correctAnswer (${correctAnswer}). Must be between 0 and ${options.length - 1}.`
        );
      }
      const question = await Question.create({
        title: title.trim(),
        description,
        type: 'MCQ',
        options: options.map((text) => ({ text: text.trim() })),
        correctAnswer,
        difficulty,
        marks,
        explanation,
        createdBy: fid,
      });
      auditLog(facultyUser, 'create_mcq_question', `questionId=${question._id}`);
      return jsonResult({
        id: String(question._id),
        title: question.title,
        type: 'MCQ',
        marks: question.marks,
        editUrl: `${facultyUrl}/faculty/mcq-questions/${question._id}/edit`,
      });
    }
  );

  server.tool(
    'update_mcq_question',
    'Update an existing MCQ owned by this faculty member.',
    {
      questionId: z.string().min(1),
      title: z.string().min(2).optional(),
      description: z.string().min(5).optional(),
      options: z.array(z.string().min(1)).min(2).max(6).optional(),
      correctAnswer: z.number().int().min(0).optional(),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
      marks: z.number().min(1).optional(),
      explanation: z.string().optional(),
    },
    async ({ questionId, title, description, options, correctAnswer, difficulty, marks, explanation }) => {
      const q = await Question.findOne({ _id: questionId, createdBy: fid, type: 'MCQ' });
      if (!q) return errorResult('MCQ question not found or not owned by you.');
      if (title !== undefined) q.title = title.trim();
      if (description !== undefined) q.description = description;
      if (options !== undefined) q.options = options.map((text) => ({ text: text.trim() }));
      if (correctAnswer !== undefined) {
        if (correctAnswer >= q.options.length) {
          return errorResult(`correctAnswer must be < ${q.options.length}`);
        }
        q.correctAnswer = correctAnswer;
      }
      if (difficulty !== undefined) q.difficulty = difficulty;
      if (marks !== undefined) q.marks = marks;
      if (explanation !== undefined) q.explanation = explanation;
      await q.save();
      auditLog(facultyUser, 'update_mcq_question', `questionId=${q._id}`);
      return jsonResult({
        id: String(q._id),
        title: q.title,
        editUrl: `${facultyUrl}/faculty/mcq-questions/${q._id}/edit`,
      });
    }
  );

  server.tool(
    'create_coding_question',
    'Create a new Coding question with starter code, examples, and test cases.',
    {
      title: z.string().min(2),
      description: z.string().min(10),
      inputFormat: z.string().optional().default(''),
      outputFormat: z.string().optional().default(''),
      constraints: z.string().optional().default(''),
      examples: z
        .array(
          z.object({
            input: z.string().default(''),
            output: z.string().default(''),
            explanation: z.string().optional().default(''),
          })
        )
        .optional()
        .default([]),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
      marks: z.number().min(1).default(20),
      allowedLanguages: z.array(z.enum(SUPPORTED_LANGUAGES)).min(1).optional().default(SUPPORTED_LANGUAGES),
      starterCode: z.record(z.string(), z.string()).optional(),
      timeLimit: z.number().min(0.5).max(15).optional().default(2),
      memoryLimit: z.number().min(32).max(1024).optional().default(256),
      comparisonMode: z.enum(['EXACT', 'TRIMMED', 'WHITESPACE_INSENSITIVE']).optional().default('TRIMMED'),
      testCases: z
        .array(
          z.object({
            input: z.string().default(''),
            expectedOutput: z.string().default(''),
            isHidden: z.boolean().default(true),
            marks: z.number().min(0).default(5),
          })
        )
        .min(1),
    },
    async (args) => {
      const starterMap = new Map();
      for (const lang of args.allowedLanguages) {
        starterMap.set(lang, args.starterCode?.[lang] ?? DEFAULT_STARTER_CODE[lang] ?? '');
      }
      const question = await Question.create({
        title: args.title.trim(),
        description: args.description,
        type: 'CODING',
        inputFormat: args.inputFormat,
        outputFormat: args.outputFormat,
        constraints: args.constraints,
        examples: args.examples,
        difficulty: args.difficulty,
        marks: args.marks,
        allowedLanguages: args.allowedLanguages,
        starterCode: starterMap,
        timeLimit: args.timeLimit,
        memoryLimit: args.memoryLimit,
        comparisonMode: args.comparisonMode,
        createdBy: fid,
      });
      const testCaseDocs = args.testCases.map((tc, index) => ({
        questionId: question._id,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        isHidden: tc.isHidden,
        marks: tc.marks,
        order: index,
      }));
      await TestCase.insertMany(testCaseDocs);
      auditLog(facultyUser, 'create_coding_question', `questionId=${question._id} tests=${testCaseDocs.length}`);
      return jsonResult({
        id: String(question._id),
        title: question.title,
        type: 'CODING',
        marks: question.marks,
        testCaseCount: testCaseDocs.length,
        editUrl: `${facultyUrl}/faculty/questions/${question._id}/edit`,
      });
    }
  );

  server.tool(
    'update_coding_question',
    'Update an existing Coding question owned by this faculty member.',
    {
      questionId: z.string().min(1),
      title: z.string().min(2).optional(),
      description: z.string().min(10).optional(),
      inputFormat: z.string().optional(),
      outputFormat: z.string().optional(),
      constraints: z.string().optional(),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
      marks: z.number().min(1).optional(),
      allowedLanguages: z.array(z.enum(SUPPORTED_LANGUAGES)).min(1).optional(),
      timeLimit: z.number().min(0.5).max(15).optional(),
      memoryLimit: z.number().min(32).max(1024).optional(),
      comparisonMode: z.enum(['EXACT', 'TRIMMED', 'WHITESPACE_INSENSITIVE']).optional(),
    },
    async ({ questionId, ...updates }) => {
      const q = await Question.findOne({ _id: questionId, createdBy: fid, type: 'CODING' });
      if (!q) return errorResult('Coding question not found or not owned by you.');
      Object.entries(updates).forEach(([k, v]) => {
        if (v !== undefined) q[k] = typeof v === 'string' && k === 'title' ? v.trim() : v;
      });
      await q.save();
      auditLog(facultyUser, 'update_coding_question', `questionId=${q._id}`);
      return jsonResult({
        id: String(q._id),
        title: q.title,
        editUrl: `${facultyUrl}/faculty/questions/${q._id}/edit`,
      });
    }
  );

  server.tool(
    'add_test_cases',
    'Add new sample or hidden test cases to an existing Coding question owned by this faculty member.',
    {
      questionId: z.string().min(1),
      testCases: z
        .array(
          z.object({
            input: z.string().default(''),
            expectedOutput: z.string().default(''),
            isHidden: z.boolean().default(true),
            marks: z.number().min(0).default(5),
          })
        )
        .min(1),
    },
    async ({ questionId, testCases }) => {
      const q = await Question.findOne({ _id: questionId, createdBy: fid, type: 'CODING' }).lean();
      if (!q) return errorResult('Coding question not found or not owned by you.');
      const existingCount = await TestCase.countDocuments({ questionId: q._id });
      const docs = testCases.map((tc, i) => ({
        questionId: q._id,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        isHidden: tc.isHidden,
        marks: tc.marks,
        order: existingCount + i,
      }));
      await TestCase.insertMany(docs);
      auditLog(facultyUser, 'add_test_cases', `questionId=${q._id} added=${docs.length}`);
      return jsonResult({ added: docs.length, totalTestCases: existingCount + docs.length });
    }
  );

  server.tool(
    'delete_question',
    'CRUCIAL: Permanently delete a Coding or MCQ question (and its test cases). Requires confirm: true.',
    {
      questionId: z.string().min(1),
      confirm: z.boolean().optional().default(false),
    },
    async ({ questionId, confirm }) => {
      const q = await Question.findOne({ _id: questionId, createdBy: fid });
      if (!q) return errorResult('Question not found or not owned by you.');
      if (!confirm) {
        return requireConfirm(
          `permanently deleting question "${q.title}"`,
          'This removes the question and all its test cases.'
        );
      }
      await TestCase.deleteMany({ questionId: q._id });
      await Question.deleteOne({ _id: q._id });
      auditLog(facultyUser, 'delete_question', `questionId=${q._id} title=${q.title}`);
      return jsonResult({ deleted: true, id: String(q._id), title: q.title });
    }
  );

  // =========================================================================
  // 6. EXAMINATIONS (FULL LIFECYCLE)
  // =========================================================================
  server.tool(
    'list_my_exams',
    'List exams created by this faculty member.',
    {
      status: z.enum(['DRAFT', 'UPCOMING', 'ACTIVE', 'EXPIRED', 'COMPLETED', 'ARCHIVED']).optional(),
      limit: z.number().int().min(1).max(50).optional().default(20),
    },
    async ({ status, limit }) => {
      const filter = { createdBy: fid };
      if (status) filter.status = status;
      const exams = await Exam.find(filter)
        .select('title duration startDate endDate totalMarks passingMarks status isPublished targetBatches targetTechnologies questions')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      return jsonResult({
        count: exams.length,
        exams: exams.map((e) => ({
          id: String(e._id),
          title: e.title,
          duration: e.duration,
          startDate: e.startDate,
          endDate: e.endDate,
          totalMarks: e.totalMarks,
          passingMarks: e.passingMarks,
          status: e.status,
          isPublished: e.isPublished,
          questionCount: e.questions?.length || 0,
          targetBatches: e.targetBatches || [],
          targetTechnologies: e.targetTechnologies || [],
          editUrl: `${facultyUrl}/faculty/exams/${e._id}/edit`,
        })),
      });
    }
  );

  server.tool(
    'get_exam_details',
    'Get full details of an exam created by this faculty member.',
    { examId: z.string().min(1) },
    async ({ examId }) => {
      const exam = await Exam.findOne({ _id: examId, createdBy: fid })
        .populate('questions.questionId', 'title type difficulty marks')
        .lean();
      if (!exam) return errorResult('Exam not found or not owned by you.');
      return jsonResult({
        id: String(exam._id),
        ...exam,
        editUrl: `${facultyUrl}/faculty/exams/${exam._id}/edit`,
      });
    }
  );

  server.tool(
    'create_draft_exam',
    'Create a DRAFT exam (never auto-published). Both targetTechnologies and targetBatches are REQUIRED — check list_my_technologies and list_my_batches first. If missing, tell the user and offer to create them.',
    {
      title: z.string().min(2),
      description: z.string().optional().default(''),
      instructions: z.string().optional(),
      duration: z.number().int().min(5).max(360),
      startDate: z.string(),
      endDate: z.string(),
      difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('INTERMEDIATE'),
      passingMarks: z.number().min(0).optional(),
      questions: z
        .array(
          z.object({
            questionId: z.string().min(1),
            marks: z.number().min(1),
            order: z.number().int().min(0).optional(),
            allowCodeRun: z.boolean().nullable().optional().default(null),
          })
        )
        .min(1),
      targetTechnologies: z.array(z.string().min(1)).min(1),
      targetBatches: z.array(z.string().min(1)).min(1),
      randomizeQuestions: z.boolean().optional().default(false),
      allowCodeRun: z.boolean().optional().default(false),
      maxViolations: z.number().int().min(1).max(20).optional().default(5),
      restrictToLaptop: z.boolean().optional().default(false),
    },
    async (args) => {
      const requestedTechs = args.targetTechnologies.map((t) => t.trim()).filter(Boolean);
      const requestedBatches = args.targetBatches.map((b) => b.trim()).filter(Boolean);

      if (!requestedTechs.length || !requestedBatches.length) {
        return errorResult(
          'Cannot create exam: BOTH a Technology and a Batch are required. Tell the user to create them first or confirm if you should create them using create_technology / create_batch.'
        );
      }

      const existingTechs = await Technology.find(
        techScopeQuery({ isActive: true, name: { $in: requestedTechs } })
      )
        .select('name')
        .lean();
      const techSet = new Set(existingTechs.map((t) => t.name));
      const missingTechs = requestedTechs.filter((n) => !techSet.has(n));
      if (missingTechs.length) {
        return errorResult(
          `Technology not found (${missingTechs.join(', ')}). Ask the user if you should create it first via create_technology.`
        );
      }

      const existingBatches = await Batch.find(
        batchOwnershipQuery({ isActive: true, name: { $in: requestedBatches } })
      )
        .select('name')
        .lean();
      const batchSet = new Set(existingBatches.map((b) => b.name));
      const missingBatches = requestedBatches.filter((n) => !batchSet.has(n));
      if (missingBatches.length) {
        return errorResult(
          `Batch not found or not assigned to you (${missingBatches.join(', ')}). Ask the user if you should create it first via create_batch.`
        );
      }

      const start = new Date(args.startDate);
      const end = new Date(args.endDate);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        return errorResult('Invalid dates: provide valid ISO 8601 startDate and endDate with endDate > startDate.');
      }

      const requestedIds = args.questions.map((q) => q.questionId);
      const ownedQuestions = await Question.find({ _id: { $in: requestedIds }, createdBy: fid })
        .select('_id')
        .lean();
      const ownedSet = new Set(ownedQuestions.map((q) => String(q._id)));
      const missingIds = requestedIds.filter((id) => !ownedSet.has(String(id)));
      if (missingIds.length) {
        return errorResult(`Questions not found or not owned by you: ${missingIds.join(', ')}`);
      }

      const formattedQuestions = args.questions.map((q, i) => ({
        questionId: q.questionId,
        marks: q.marks,
        order: q.order ?? i,
        allowCodeRun: q.allowCodeRun ?? null,
      }));
      const totalMarks = formattedQuestions.reduce((s, q) => s + q.marks, 0);
      const passingMarks = args.passingMarks ?? Math.round(totalMarks * 0.4);
      if (passingMarks > totalMarks) {
        return errorResult(`passingMarks (${passingMarks}) cannot exceed totalMarks (${totalMarks}).`);
      }

      const exam = await Exam.create({
        title: args.title.trim(),
        description: args.description,
        ...(args.instructions ? { instructions: args.instructions } : {}),
        duration: args.duration,
        startDate: start,
        endDate: end,
        totalMarks,
        passingMarks,
        difficulty: args.difficulty,
        status: 'DRAFT',
        isPublished: false,
        isPractice: false,
        questions: formattedQuestions,
        randomizeQuestions: args.randomizeQuestions,
        allowCodeRun: args.allowCodeRun,
        maxViolations: args.maxViolations,
        restrictToLaptop: args.restrictToLaptop,
        organization: org,
        technology: requestedTechs[0],
        targetTechnologies: requestedTechs,
        targetBatches: requestedBatches,
        createdBy: fid,
      });

      auditLog(facultyUser, 'create_draft_exam', `examId=${exam._id} title=${exam.title}`);
      return jsonResult({
        id: String(exam._id),
        title: exam.title,
        status: exam.status,
        isPublished: exam.isPublished,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        targetTechnologies: exam.targetTechnologies,
        targetBatches: exam.targetBatches,
        editUrl: `${facultyUrl}/faculty/exams/${exam._id}/edit`,
      });
    }
  );

  server.tool(
    'update_exam',
    'Update an existing exam owned by this faculty member (schedule, duration, instructions, questions, batches, proctoring settings).',
    {
      examId: z.string().min(1),
      title: z.string().min(2).optional(),
      description: z.string().optional(),
      instructions: z.string().optional(),
      duration: z.number().int().min(5).max(360).optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      passingMarks: z.number().min(0).optional(),
      difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
      randomizeQuestions: z.boolean().optional(),
      allowCodeRun: z.boolean().optional(),
      maxViolations: z.number().int().min(1).max(20).optional(),
      restrictToLaptop: z.boolean().optional(),
      targetTechnologies: z.array(z.string().min(1)).min(1).optional(),
      targetBatches: z.array(z.string().min(1)).min(1).optional(),
    },
    async ({ examId, startDate, endDate, ...updates }) => {
      const exam = await Exam.findOne({ _id: examId, createdBy: fid });
      if (!exam) return errorResult('Exam not found or not owned by you.');
      if (startDate !== undefined) exam.startDate = new Date(startDate);
      if (endDate !== undefined) exam.endDate = new Date(endDate);
      if (exam.endDate <= exam.startDate) {
        return errorResult('endDate must be later than startDate.');
      }
      Object.entries(updates).forEach(([k, v]) => {
        if (v !== undefined) exam[k] = k === 'title' ? v.trim() : v;
      });
      if (updates.targetTechnologies?.length) exam.technology = updates.targetTechnologies[0];
      if (exam.passingMarks > exam.totalMarks) {
        return errorResult(`passingMarks (${exam.passingMarks}) cannot exceed totalMarks (${exam.totalMarks}).`);
      }
      await exam.save();
      auditLog(facultyUser, 'update_exam', `examId=${exam._id}`);
      return jsonResult({
        id: String(exam._id),
        title: exam.title,
        status: exam.status,
        isPublished: exam.isPublished,
        editUrl: `${facultyUrl}/faculty/exams/${exam._id}/edit`,
      });
    }
  );

  server.tool(
    'publish_exam',
    'CRUCIAL: Publish a DRAFT exam so students in its target batches can see and take it. Requires confirm: true.',
    {
      examId: z.string().min(1),
      confirm: z.boolean().optional().default(false),
    },
    async ({ examId, confirm }) => {
      const exam = await Exam.findOne({ _id: examId, createdBy: fid });
      if (!exam) return errorResult('Exam not found or not owned by you.');
      if (!exam.questions?.length) {
        return errorResult('Cannot publish an exam with 0 questions.');
      }
      if (!exam.targetTechnologies?.length || !exam.targetBatches?.length) {
        return errorResult('Cannot publish an exam without both Technology and Batch assigned.');
      }
      if (!confirm) {
        return requireConfirm(
          `publishing exam "${exam.title}"`,
          `It will become visible to students in batch(es): ${exam.targetBatches.join(', ')} (${exam.totalMarks} marks, ${exam.duration} min).`
        );
      }
      exam.isPublished = true;
      exam.status = exam.getComputedStatus();
      await exam.save();
      auditLog(facultyUser, 'publish_exam', `examId=${exam._id} title=${exam.title}`);
      return jsonResult({
        id: String(exam._id),
        title: exam.title,
        status: exam.status,
        isPublished: exam.isPublished,
        studentExamUrl: `${studentUrl}/exams`,
      });
    }
  );

  server.tool(
    'unpublish_exam',
    'CRUCIAL: Revert a published exam back to DRAFT so students can no longer access it. Requires confirm: true.',
    {
      examId: z.string().min(1),
      confirm: z.boolean().optional().default(false),
    },
    async ({ examId, confirm }) => {
      const exam = await Exam.findOne({ _id: examId, createdBy: fid });
      if (!exam) return errorResult('Exam not found or not owned by you.');
      if (!confirm) {
        return requireConfirm(
          `unpublishing exam "${exam.title}"`,
          'It will be hidden from students immediately.'
        );
      }
      exam.isPublished = false;
      exam.status = 'DRAFT';
      await exam.save();
      auditLog(facultyUser, 'unpublish_exam', `examId=${exam._id}`);
      return jsonResult({ id: String(exam._id), status: 'DRAFT', isPublished: false });
    }
  );

  server.tool(
    'delete_exam',
    'CRUCIAL: Permanently delete an exam owned by this faculty member. Requires confirm: true.',
    {
      examId: z.string().min(1),
      confirm: z.boolean().optional().default(false),
    },
    async ({ examId, confirm }) => {
      const exam = await Exam.findOne({ _id: examId, createdBy: fid });
      if (!exam) return errorResult('Exam not found or not owned by you.');
      const attemptCount = await ExamAttempt.countDocuments({ examId: exam._id });
      if (!confirm) {
        return requireConfirm(
          `permanently deleting exam "${exam.title}"`,
          attemptCount > 0
            ? `WARNING: This exam already has ${attemptCount} student attempt(s).`
            : 'This action cannot be undone.'
        );
      }
      await Exam.deleteOne({ _id: exam._id });
      auditLog(facultyUser, 'delete_exam', `examId=${exam._id} attempts=${attemptCount}`);
      return jsonResult({ deleted: true, id: String(exam._id), title: exam.title });
    }
  );

  // =========================================================================
  // 7. RESULTS, PROCTORING & RETAKES
  // =========================================================================
  server.tool(
    'list_exam_results',
    'List student attempts/results for exams owned by this faculty member.',
    {
      examId: z.string().optional(),
      resultStatus: z.enum(['PENDING', 'PASS', 'FAIL', 'TERMINATED', 'ONGOING']).optional(),
      limit: z.number().int().min(1).max(100).optional().default(30),
    },
    async ({ examId, resultStatus, limit }) => {
      const myExamIds = await Exam.find({ createdBy: fid }).distinct('_id');
      const filter = { examId: { $in: myExamIds } };
      if (examId) {
        if (!myExamIds.some((id) => String(id) === String(examId))) {
          return errorResult('Exam not found or does not belong to your account.');
        }
        filter.examId = examId;
      }
      if (resultStatus) filter.resultStatus = resultStatus;

      const attempts = await ExamAttempt.find(filter)
        .populate('userId', 'name studentId email batch')
        .populate('examId', 'title totalMarks passingMarks')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      return jsonResult({
        count: attempts.length,
        results: attempts.map((a) => ({
          attemptId: String(a._id),
          student: a.userId?.name || 'Unknown',
          studentId: a.userId?.studentId || null,
          batch: a.userId?.batch || '',
          exam: a.examId?.title || 'Unknown',
          status: a.status,
          resultStatus: a.resultStatus,
          score: `${a.totalScore}/${a.maxScore}`,
          percentage: a.percentage,
          violationCount: a.violationCount,
          terminationReason: a.terminationReason || '',
          submittedAt: a.submittedAt,
          detailUrl: `${facultyUrl}/faculty/results/${a._id}`,
        })),
      });
    }
  );

  server.tool(
    'get_result_details',
    'Inspect full violation log, scores, and metadata for a specific student attempt on one of this faculty member exams.',
    { attemptId: z.string().min(1) },
    async ({ attemptId }) => {
      const attempt = await ExamAttempt.findById(attemptId)
        .populate('userId', 'name studentId email batch technology')
        .populate('examId', 'title createdBy totalMarks passingMarks')
        .lean();
      if (!attempt || String(attempt.examId?.createdBy) !== String(fid)) {
        return errorResult('Result not found or does not belong to one of your exams.');
      }
      return jsonResult({
        attemptId: String(attempt._id),
        student: attempt.userId,
        exam: {
          id: String(attempt.examId._id),
          title: attempt.examId.title,
          totalMarks: attempt.examId.totalMarks,
          passingMarks: attempt.examId.passingMarks,
        },
        status: attempt.status,
        resultStatus: attempt.resultStatus,
        totalScore: attempt.totalScore,
        maxScore: attempt.maxScore,
        percentage: attempt.percentage,
        violationCount: attempt.violationCount,
        terminationReason: attempt.terminationReason,
        events: attempt.events || [],
        detailUrl: `${facultyUrl}/faculty/results/${attempt._id}`,
      });
    }
  );

  server.tool(
    'allow_student_retake',
    'CRUCIAL: Delete a previous attempt (and its submissions) so the student can retake the exam. Requires confirm: true.',
    {
      attemptId: z.string().min(1),
      confirm: z.boolean().optional().default(false),
    },
    async ({ attemptId, confirm }) => {
      const attempt = await ExamAttempt.findById(attemptId)
        .populate('userId', 'name studentId')
        .populate('examId', 'title createdBy');
      if (!attempt || String(attempt.examId?.createdBy) !== String(fid)) {
        return errorResult('Attempt not found or does not belong to one of your exams.');
      }
      if (!confirm) {
        return requireConfirm(
          `granting a retake for "${attempt.userId?.name}" on "${attempt.examId?.title}"`,
          'This removes the previous attempt and submissions so the student can take the exam again.'
        );
      }
      await Submission.deleteMany({ attemptId: attempt._id });
      await ExamAttempt.deleteOne({ _id: attempt._id });
      auditLog(
        facultyUser,
        'allow_student_retake',
        `attemptId=${attemptId} student=${attempt.userId?.name} exam=${attempt.examId?.title}`
      );
      return jsonResult({
        retakeAllowed: true,
        student: attempt.userId?.name,
        exam: attempt.examId?.title,
      });
    }
  );

  // =========================================================================
  // 8. SECURITY SETTINGS
  // =========================================================================
  server.tool(
    'update_laptop_restriction',
    'Enable or disable restricting your students to laptop/desktop screens only (>= 1024px wide).',
    { restrictStudentLaptopOnly: z.boolean() },
    async ({ restrictStudentLaptopOnly }) => {
      await User.updateOne({ _id: fid }, { $set: { restrictStudentLaptopOnly } });
      facultyUser.restrictStudentLaptopOnly = restrictStudentLaptopOnly;
      auditLog(facultyUser, 'update_laptop_restriction', `enabled=${restrictStudentLaptopOnly}`);
      return jsonResult({ restrictStudentLaptopOnly });
    }
  );

  return server;
}

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { config } from '../config/index.js';
import { Exam } from '../models/Exam.js';
import { Question } from '../models/Question.js';
import { TestCase } from '../models/TestCase.js';
import { Batch } from '../models/Batch.js';
import { Technology } from '../models/Technology.js';
import { SUPPORTED_LANGUAGES, DEFAULT_STARTER_CODE } from '../utils/starterCode.js';

function getFrontendBaseUrl() {
  const url = config.clientUrl || 'https://faculty.skillcodex.tech';
  return url.replace(/\/$/, '');
}

function jsonResult(data) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errorResult(message) {
  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: message,
      },
    ],
  };
}

/**
 * Builds a Faculty-scoped MCP server instance.
 * Every tool executes strictly under the authenticated faculty user's identity & ownership rules.
 */
export function createFacultyMcpServer(facultyUser) {
  const server = new McpServer({
    name: 'codeassess-faculty-mcp',
    version: '1.0.0',
  });

  const baseUrl = getFrontendBaseUrl();

  // 1. get_my_profile
  server.tool(
    'get_my_profile',
    'Get the authenticated faculty member profile, organization, and assigned technologies.',
    {},
    async () => {
      return jsonResult({
        id: String(facultyUser._id),
        name: facultyUser.name,
        email: facultyUser.email || null,
        facultyId: facultyUser.facultyId || null,
        role: facultyUser.role,
        organization: facultyUser.organization || '',
        technology: facultyUser.technology || '',
        technologies: facultyUser.technologies || [],
      });
    }
  );

  // 2. list_my_batches
  server.tool(
    'list_my_batches',
    'List active student batches created by or assigned to this faculty member.',
    {},
    async () => {
      const batches = await Batch.find({
        isActive: true,
        $or: [{ createdBy: facultyUser._id }, { assignedFaculties: facultyUser._id }],
      })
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

  // 3. list_my_technologies
  server.tool(
    'list_my_technologies',
    'List active technologies available in the faculty member organization.',
    {},
    async () => {
      const filter = { isActive: true };
      if (facultyUser.organization) {
        filter.organization = facultyUser.organization;
      } else {
        filter.createdBy = facultyUser._id;
      }

      const technologies = await Technology.find(filter)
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

  // 3b. create_technology
  server.tool(
    'create_technology',
    'Create a new Technology track in the faculty member organization so it can be linked to batches and exams.',
    {
      name: z.string().min(2).max(100).describe('Technology name (e.g. JavaScript, Python, Java)'),
      description: z.string().optional().default('').describe('Optional short description'),
    },
    async ({ name, description }) => {
      const trimmedName = name.trim();
      const org = facultyUser.organization || '';
      if (!org) {
        return errorResult(
          'Your faculty account does not have an organization assigned. Please ask an Admin to assign an organization before creating a technology.'
        );
      }

      const existing = await Technology.findOne({
        name: { $regex: new RegExp(`^${trimmedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
        organization: org,
      }).lean();

      if (existing) {
        return jsonResult({
          id: String(existing._id),
          name: existing.name,
          organization: existing.organization,
          alreadyExisted: true,
          message: `Technology "${existing.name}" already exists in ${org}. You can use it now.`,
        });
      }

      const tech = await Technology.create({
        name: trimmedName,
        organization: org,
        description: description || '',
        createdBy: facultyUser._id,
        isActive: true,
      });

      return jsonResult({
        id: String(tech._id),
        name: tech.name,
        organization: tech.organization,
        alreadyExisted: false,
        message: `Technology "${tech.name}" created successfully.`,
      });
    }
  );

  // 3c. create_batch
  server.tool(
    'create_batch',
    'Create a new student Batch under a Technology in the faculty member account so exams can be targeted to it.',
    {
      name: z.string().min(2).max(100).describe('Batch name (e.g. JS-Morning-2026)'),
      technology: z.string().min(1).describe('Name of an existing Technology in the faculty organization'),
      department: z.string().optional().default('').describe('Optional department name'),
      description: z.string().optional().default('').describe('Optional description'),
    },
    async ({ name, technology, department, description }) => {
      const trimmedName = name.trim();
      const trimmedTech = technology.trim();
      const org = facultyUser.organization || '';

      // Verify the technology exists first
      const techFilter = { isActive: true, name: trimmedTech };
      if (org) techFilter.organization = org;
      else techFilter.createdBy = facultyUser._id;

      const techDoc = await Technology.findOne(techFilter).lean();
      if (!techDoc) {
        return errorResult(
          `Technology "${trimmedTech}" does not exist yet. Please create it first (or ask the user if you should call create_technology for "${trimmedTech}").`
        );
      }

      const existing = await Batch.findOne({
        name: trimmedName,
        technology: techDoc.name,
        organization: org,
        createdBy: facultyUser._id,
      }).lean();

      if (existing) {
        return jsonResult({
          id: String(existing._id),
          name: existing.name,
          technology: existing.technology,
          organization: existing.organization,
          alreadyExisted: true,
          message: `Batch "${existing.name}" already exists under "${techDoc.name}". You can use it now.`,
        });
      }

      const batch = await Batch.create({
        name: trimmedName,
        technology: techDoc.name,
        organization: org,
        department: department || '',
        description: description || '',
        createdBy: facultyUser._id,
        assignedFaculties: [facultyUser._id],
        isActive: true,
      });

      return jsonResult({
        id: String(batch._id),
        name: batch.name,
        technology: batch.technology,
        organization: batch.organization,
        alreadyExisted: false,
        message: `Batch "${batch.name}" created successfully under "${techDoc.name}".`,
      });
    }
  );

  // 4. list_my_questions
  server.tool(
    'list_my_questions',
    'Search existing CODING or MCQ questions created by this faculty member so they can be reused in exams.',
    {
      type: z.enum(['CODING', 'MCQ']).optional().describe('Filter by question type'),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional().describe('Filter by difficulty'),
      search: z.string().optional().describe('Keyword search in title or description'),
      limit: z.number().int().min(1).max(50).optional().default(20),
    },
    async ({ type, difficulty, search, limit }) => {
      const filter = { createdBy: facultyUser._id };
      if (type) filter.type = type;
      if (difficulty) filter.difficulty = difficulty;
      if (search && search.trim()) {
        const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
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
              ? `${baseUrl}/faculty/mcq-questions/${q._id}/edit`
              : `${baseUrl}/faculty/questions/${q._id}/edit`,
        })),
      });
    }
  );

  // 5. create_mcq_question
  server.tool(
    'create_mcq_question',
    'Create a new Multiple Choice Question (MCQ) in the faculty question bank.',
    {
      title: z.string().min(2).describe('Short question title'),
      description: z.string().min(5).describe('Full question prompt/body'),
      options: z
        .array(z.string().min(1))
        .min(2)
        .max(6)
        .describe('Answer choices (2 to 6 options)'),
      correctAnswer: z
        .number()
        .int()
        .min(0)
        .describe('0-based index of the correct option in options array'),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
      marks: z.number().min(1).default(2),
      explanation: z.string().optional().default(''),
    },
    async ({ title, description, options, correctAnswer, difficulty, marks, explanation }) => {
      if (correctAnswer >= options.length) {
        return errorResult(
          `Invalid correctAnswer index (${correctAnswer}). Must be between 0 and ${options.length - 1}.`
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
        createdBy: facultyUser._id,
      });

      return jsonResult({
        id: String(question._id),
        title: question.title,
        type: 'MCQ',
        difficulty: question.difficulty,
        marks: question.marks,
        editUrl: `${baseUrl}/faculty/mcq-questions/${question._id}/edit`,
      });
    }
  );

  // 6. create_coding_question
  server.tool(
    'create_coding_question',
    'Create a new Coding question with optional starter code, examples, and test cases in the faculty question bank.',
    {
      title: z.string().min(2).describe('Question title'),
      description: z.string().min(10).describe('Full problem statement'),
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
      allowedLanguages: z
        .array(z.enum(SUPPORTED_LANGUAGES))
        .min(1)
        .optional()
        .default(SUPPORTED_LANGUAGES),
      starterCode: z
        .record(z.string(), z.string())
        .optional()
        .describe('Map of language -> starter code'),
      timeLimit: z.number().min(0.5).max(15).optional().default(2),
      memoryLimit: z.number().min(32).max(1024).optional().default(256),
      comparisonMode: z
        .enum(['EXACT', 'TRIMMED', 'WHITESPACE_INSENSITIVE'])
        .optional()
        .default('TRIMMED'),
      testCases: z
        .array(
          z.object({
            input: z.string().default(''),
            expectedOutput: z.string().default(''),
            isHidden: z.boolean().default(true),
            marks: z.number().min(0).default(5),
          })
        )
        .min(1)
        .describe('At least 1 sample or hidden test case'),
    },
    async (args) => {
      const starterMap = new Map();
      for (const lang of args.allowedLanguages) {
        starterMap.set(
          lang,
          args.starterCode?.[lang] ?? DEFAULT_STARTER_CODE[lang] ?? ''
        );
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
        createdBy: facultyUser._id,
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

      return jsonResult({
        id: String(question._id),
        title: question.title,
        type: 'CODING',
        difficulty: question.difficulty,
        marks: question.marks,
        testCaseCount: testCaseDocs.length,
        editUrl: `${baseUrl}/faculty/questions/${question._id}/edit`,
      });
    }
  );

  // 7. create_draft_exam
  server.tool(
    'create_draft_exam',
    'Create a DRAFT exam (never auto-published) linked to existing questions owned by this faculty member. IMPORTANT: Both targetTechnologies and targetBatches are REQUIRED. Always check list_my_technologies and list_my_batches first. If either is missing, do NOT create the exam — tell the user that a Technology and Batch are required first, and ask if they want to create them in the portal or have you create them using create_technology / create_batch.',
    {
      title: z.string().min(2).describe('Exam title'),
      description: z.string().optional().default(''),
      instructions: z.string().optional(),
      duration: z.number().int().min(5).max(360).describe('Duration in minutes (5-360)'),
      startDate: z.string().describe('ISO 8601 start date/time string'),
      endDate: z.string().describe('ISO 8601 end date/time string (must be after startDate)'),
      difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('INTERMEDIATE'),
      passingMarks: z.number().min(0).optional().describe('Defaults to 40% of totalMarks'),
      questions: z
        .array(
          z.object({
            questionId: z.string().min(1),
            marks: z.number().min(1),
            order: z.number().int().min(0).optional(),
            allowCodeRun: z.boolean().nullable().optional().default(null),
          })
        )
        .min(1)
        .describe('Questions to attach to this exam'),
      targetTechnologies: z
        .array(z.string().min(1))
        .min(1, 'At least one targetTechnology is required to create an exam.')
        .describe('REQUIRED: At least one existing Technology name from list_my_technologies'),
      targetBatches: z
        .array(z.string().min(1))
        .min(1, 'At least one targetBatch is required to create an exam.')
        .describe('REQUIRED: At least one existing Batch name from list_my_batches'),
      randomizeQuestions: z.boolean().optional().default(false),
      allowCodeRun: z.boolean().optional().default(false),
      maxViolations: z.number().int().min(1).max(20).optional().default(5),
      restrictToLaptop: z.boolean().optional().default(false),
    },
    async (args) => {
      // Strictly require at least one Technology AND one Batch
      const requestedTechs = (args.targetTechnologies || []).map((t) => t.trim()).filter(Boolean);
      const requestedBatches = (args.targetBatches || []).map((b) => b.trim()).filter(Boolean);

      if (requestedTechs.length === 0 || requestedBatches.length === 0) {
        return errorResult(
          'Cannot create exam: BOTH a Technology and a Batch are required. Please tell the user: "To create this exam, a Technology and a Batch must exist first. Please create them in your portal, or let me know if you want me to create them for you."'
        );
      }

      // Verify targetTechnologies exist in the faculty member's organization
      const techFilter = {
        isActive: true,
        name: { $in: requestedTechs },
      };
      if (facultyUser.organization) {
        techFilter.organization = facultyUser.organization;
      } else {
        techFilter.createdBy = facultyUser._id;
      }
      const existingTechs = await Technology.find(techFilter).select('name').lean();
      const existingTechSet = new Set(existingTechs.map((t) => t.name));
      const missingTechs = requestedTechs.filter((name) => !existingTechSet.has(name));
      if (missingTechs.length > 0) {
        return errorResult(
          `Cannot create exam: Technology not found (${missingTechs.join(', ')}). Tell the user: "The technology '${missingTechs.join(', ')}' does not exist yet. Please create it first in My Technologies, or confirm if you'd like me to create it for you (via create_technology)."`
        );
      }

      // Verify targetBatches belong to or are assigned to this faculty
      const accessibleBatches = await Batch.find({
        isActive: true,
        name: { $in: requestedBatches },
        $or: [{ createdBy: facultyUser._id }, { assignedFaculties: facultyUser._id }],
      })
        .select('name')
        .lean();

      const accessibleBatchSet = new Set(accessibleBatches.map((b) => b.name));
      const missingBatches = requestedBatches.filter((name) => !accessibleBatchSet.has(name));
      if (missingBatches.length > 0) {
        return errorResult(
          `Cannot create exam: Batch not found or not assigned to you (${missingBatches.join(', ')}). Tell the user: "The batch '${missingBatches.join(', ')}' does not exist yet. Please create it first in My Batches, or confirm if you'd like me to create it for you (via create_batch)."`
        );
      }

      const start = new Date(args.startDate);
      const end = new Date(args.endDate);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return errorResult('Invalid startDate or endDate. Please provide valid ISO 8601 dates.');
      }
      if (end <= start) {
        return errorResult('endDate must be later than startDate.');
      }

      // Verify all question IDs belong to this faculty member
      const requestedIds = args.questions.map((q) => q.questionId);
      const ownedQuestions = await Question.find({
        _id: { $in: requestedIds },
        createdBy: facultyUser._id,
      })
        .select('_id')
        .lean();

      const ownedSet = new Set(ownedQuestions.map((q) => String(q._id)));
      const missingIds = requestedIds.filter((id) => !ownedSet.has(String(id)));
      if (missingIds.length > 0) {
        return errorResult(
          `These questionIds were not found or do not belong to your account: ${missingIds.join(', ')}`
        );
      }

      const formattedQuestions = args.questions.map((q, index) => ({
        questionId: q.questionId,
        marks: q.marks,
        order: q.order ?? index,
        allowCodeRun: q.allowCodeRun ?? null,
      }));

      const totalMarks = formattedQuestions.reduce((sum, q) => sum + q.marks, 0);
      const passingMarks =
        args.passingMarks !== undefined
          ? args.passingMarks
          : Math.round(totalMarks * 0.4);

      if (passingMarks > totalMarks) {
        return errorResult(
          `passingMarks (${passingMarks}) cannot exceed totalMarks (${totalMarks}).`
        );
      }

      const examData = {
        title: args.title.trim(),
        description: args.description,
        duration: args.duration,
        startDate: start,
        endDate: end,
        totalMarks,
        passingMarks,
        difficulty: args.difficulty,
        // ALWAYS DRAFT & UNPUBLISHED — faculty must review and publish in the web UI
        status: 'DRAFT',
        isPublished: false,
        isPractice: false,
        questions: formattedQuestions,
        randomizeQuestions: args.randomizeQuestions,
        allowCodeRun: args.allowCodeRun,
        maxViolations: args.maxViolations,
        restrictToLaptop: args.restrictToLaptop,
        organization: facultyUser.organization || '',
        technology: args.targetTechnologies[0] || facultyUser.technology || '',
        targetTechnologies: args.targetTechnologies,
        targetBatches: args.targetBatches,
        createdBy: facultyUser._id,
      };

      if (args.instructions) {
        examData.instructions = args.instructions;
      }

      const exam = await Exam.create(examData);

      return jsonResult({
        id: String(exam._id),
        title: exam.title,
        status: exam.status,
        isPublished: exam.isPublished,
        duration: exam.duration,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        questionCount: exam.questions.length,
        targetBatches: exam.targetBatches,
        targetTechnologies: exam.targetTechnologies,
        editUrl: `${baseUrl}/faculty/exams/${exam._id}/edit`,
        message: 'Draft exam created. Open editUrl to review questions and publish.',
      });
    }
  );

  return server;
}

import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import path from 'path';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Organization } from '../models/Organization.js';
import { Technology } from '../models/Technology.js';
import { Batch } from '../models/Batch.js';
import { Question } from '../models/Question.js';
import { TestCase } from '../models/TestCase.js';
import { Exam } from '../models/Exam.js';
import { SUPPORTED_LANGUAGES, DEFAULT_STARTER_CODE } from '../utils/starterCode.js';
import { logger } from '../utils/logger.js';

const DEMO_ORG_NAME = 'ShapeMySkills';
const DEMO_TECH_NAME = 'JavaScript';
const DEMO_BATCH_NAME = 'Demo-Batch-2026';

const DEMO_FACULTY_EMAIL = 'faculty@demo.skillcodex.tech';
const DEMO_FACULTY_ID = 'FAC-DEMO-001';
const DEMO_FACULTY_PASSWORD = 'Faculty@123';

const DEMO_STUDENT_EMAIL = 'student@demo.skillcodex.tech';
const DEMO_STUDENT_ID = 'STU-DEMO-001';
const DEMO_STUDENT_PASSWORD = 'Student@123';

const DEMO_EXAM_TITLE = 'Demo JavaScript Assessment';

/**
 * Idempotently seeds a complete demo set owned by a demo FACULTY account (NOT admin):
 * - 1 Demo Faculty login
 * - 1 Demo Organization, 1 Technology, 1 Batch
 * - 1 Demo Student login (createdBy the demo faculty, assigned to Demo Batch)
 * - 2 Demo MCQs + 1 Demo Coding Question with 3 TestCases (createdBy the demo faculty)
 * - 1 Demo Exam (createdBy the demo faculty, published & active)
 *
 * Safe to run on every backend restart: skips anything that already exists.
 */
export async function seedDemoData(exitOnComplete = false) {
  try {
    await connectDB();

    let createdCount = 0;

    // 1. Demo Faculty (never overwrites if already exists)
    let faculty = await User.findOne({
      $or: [{ email: DEMO_FACULTY_EMAIL }, { facultyId: DEMO_FACULTY_ID }],
    });

    if (!faculty) {
      const passwordHash = await bcrypt.hash(DEMO_FACULTY_PASSWORD, 10);
      faculty = await User.create({
        name: 'Demo Faculty',
        email: DEMO_FACULTY_EMAIL,
        facultyId: DEMO_FACULTY_ID,
        passwordHash,
        plainPassword: DEMO_FACULTY_PASSWORD,
        role: 'FACULTY',
        organization: DEMO_ORG_NAME,
        technology: DEMO_TECH_NAME,
        technologies: [DEMO_TECH_NAME],
        isActive: true,
        isVerified: true,
      });
      createdCount += 1;
      logger.info(`[Demo Seeder] Created demo faculty: ${DEMO_FACULTY_EMAIL} / ${DEMO_FACULTY_ID}`);
    }

    // 2. Demo Organization
    let org = await Organization.findOne({ name: DEMO_ORG_NAME });
    if (!org) {
      org = await Organization.create({
        name: DEMO_ORG_NAME,
        code: 'SMS',
        description: 'Demo organization for ShapeMySkills Pvt. Ltd.',
        website: 'https://shapemyskills.in/',
        createdBy: faculty._id,
        isActive: true,
      });
      createdCount += 1;
      logger.info(`[Demo Seeder] Created demo organization: ${DEMO_ORG_NAME}`);
    }

    // 3. Demo Technology
    let tech = await Technology.findOne({ name: DEMO_TECH_NAME, organization: DEMO_ORG_NAME });
    if (!tech) {
      tech = await Technology.create({
        name: DEMO_TECH_NAME,
        organization: DEMO_ORG_NAME,
        description: 'Core JavaScript fundamentals and problem solving',
        createdBy: faculty._id,
        isActive: true,
      });
      createdCount += 1;
      logger.info(`[Demo Seeder] Created demo technology: ${DEMO_TECH_NAME}`);
    }

    // 4. Demo Batch
    let batch = await Batch.findOne({
      name: DEMO_BATCH_NAME,
      technology: DEMO_TECH_NAME,
      organization: DEMO_ORG_NAME,
      createdBy: faculty._id,
    });
    if (!batch) {
      batch = await Batch.create({
        name: DEMO_BATCH_NAME,
        technology: DEMO_TECH_NAME,
        organization: DEMO_ORG_NAME,
        department: 'Computer Science',
        description: 'Demo student cohort for testing exams and workflows',
        createdBy: faculty._id,
        assignedFaculties: [faculty._id],
        isActive: true,
      });
      createdCount += 1;
      logger.info(`[Demo Seeder] Created demo batch: ${DEMO_BATCH_NAME}`);
    }

    // 5. Demo Student (created BY the demo faculty, NOT admin)
    let student = await User.findOne({
      $or: [{ email: DEMO_STUDENT_EMAIL }, { studentId: DEMO_STUDENT_ID }],
    });
    if (!student) {
      const passwordHash = await bcrypt.hash(DEMO_STUDENT_PASSWORD, 10);
      student = await User.create({
        name: 'Demo Student',
        email: DEMO_STUDENT_EMAIL,
        studentId: DEMO_STUDENT_ID,
        rollNumber: DEMO_STUDENT_ID,
        passwordHash,
        plainPassword: DEMO_STUDENT_PASSWORD,
        role: 'USER',
        organization: DEMO_ORG_NAME,
        technology: DEMO_TECH_NAME,
        technologies: [DEMO_TECH_NAME],
        batch: DEMO_BATCH_NAME,
        batchId: batch._id,
        createdBy: faculty._id,
        assignedFaculties: [faculty._id],
        isActive: true,
        isVerified: true,
      });
      createdCount += 1;
      logger.info(`[Demo Seeder] Created demo student: ${DEMO_STUDENT_EMAIL} / ${DEMO_STUDENT_ID}`);
    }

    // 6. Demo Questions (created BY the demo faculty, NOT admin)
    const demoMcqs = [
      {
        title: 'Demo MCQ: Strict Equality in JavaScript',
        description: 'What is the output of `console.log(5 === "5")` in JavaScript?',
        options: [{ text: 'true' }, { text: 'false' }, { text: 'undefined' }, { text: 'TypeError' }],
        correctAnswer: 1,
        difficulty: 'EASY',
        marks: 2,
        explanation: 'The strict equality operator (===) compares both value and type without coercion, so 5 (number) !== "5" (string).',
      },
      {
        title: 'Demo MCQ: Array Method for Filtering',
        description: 'Which JavaScript array method returns a new array containing only elements that satisfy a given condition?',
        options: [{ text: 'map()' }, { text: 'reduce()' }, { text: 'filter()' }, { text: 'forEach()' }],
        correctAnswer: 2,
        difficulty: 'EASY',
        marks: 2,
        explanation: 'filter() creates a new array with all elements that pass the test implemented by the provided function.',
      },
    ];

    const questionEntries = [];
    for (const mcq of demoMcqs) {
      let q = await Question.findOne({ title: mcq.title, createdBy: faculty._id });
      if (!q) {
        q = await Question.create({
          ...mcq,
          type: 'MCQ',
          createdBy: faculty._id,
        });
        createdCount += 1;
      }
      questionEntries.push({ questionId: q._id, marks: q.marks, order: questionEntries.length });
    }

    const codingTitle = 'Demo Coding: Sum of Two Numbers';
    let codingQ = await Question.findOne({ title: codingTitle, createdBy: faculty._id });
    if (!codingQ) {
      const starterMap = new Map();
      for (const lang of SUPPORTED_LANGUAGES) {
        starterMap.set(lang, DEFAULT_STARTER_CODE[lang] || '');
      }
      codingQ = await Question.create({
        title: codingTitle,
        description: 'Given two space-separated integers A and B, print their sum.',
        type: 'CODING',
        inputFormat: 'A single line containing two space-separated integers A and B.',
        outputFormat: 'Print a single integer representing A + B.',
        constraints: '-10^9 <= A, B <= 10^9',
        examples: [{ input: '3 7', output: '10', explanation: '3 + 7 equals 10.' }],
        difficulty: 'EASY',
        marks: 16,
        allowedLanguages: SUPPORTED_LANGUAGES,
        starterCode: starterMap,
        timeLimit: 2,
        memoryLimit: 256,
        comparisonMode: 'TRIMMED',
        createdBy: faculty._id,
      });
      await TestCase.insertMany([
        { questionId: codingQ._id, input: '3 7\n', expectedOutput: '10', isHidden: false, marks: 4, order: 0 },
        { questionId: codingQ._id, input: '-5 12\n', expectedOutput: '7', isHidden: true, marks: 6, order: 1 },
        { questionId: codingQ._id, input: '100 250\n', expectedOutput: '350', isHidden: true, marks: 6, order: 2 },
      ]);
      createdCount += 1;
    }
    questionEntries.push({ questionId: codingQ._id, marks: codingQ.marks, order: questionEntries.length });

    // 7. Demo Exam (created BY the demo faculty, NOT admin)
    const existingExam = await Exam.findOne({ title: DEMO_EXAM_TITLE, createdBy: faculty._id });
    if (!existingExam) {
      const now = Date.now();
      const totalMarks = questionEntries.reduce((sum, q) => sum + q.marks, 0);
      await Exam.create({
        title: DEMO_EXAM_TITLE,
        description: 'Demo assessment created automatically for faculty & student testing.',
        duration: 30,
        startDate: new Date(now - 60 * 60 * 1000),
        endDate: new Date(now + 365 * 24 * 60 * 60 * 1000),
        totalMarks,
        passingMarks: Math.round(totalMarks * 0.4),
        difficulty: 'BEGINNER',
        status: 'ACTIVE',
        isPublished: true,
        isPractice: false,
        questions: questionEntries,
        randomizeQuestions: false,
        allowCodeRun: true,
        maxViolations: 5,
        restrictToLaptop: false,
        organization: DEMO_ORG_NAME,
        technology: DEMO_TECH_NAME,
        targetTechnologies: [DEMO_TECH_NAME],
        targetBatches: [DEMO_BATCH_NAME],
        createdBy: faculty._id,
      });
      createdCount += 1;
      logger.info(`[Demo Seeder] Created demo exam: ${DEMO_EXAM_TITLE}`);
    }

    if (createdCount === 0) {
      logger.info('[Demo Seeder] Demo data already present. Skipping.');
    } else {
      logger.info(`[Demo Seeder] Finished seeding demo data (${createdCount} new record(s) created).`);
    }
  } catch (err) {
    logger.warn(`[Demo Seeder] Error: ${err.message}`);
  } finally {
    if (exitOnComplete) process.exit(0);
  }
}

// Allow running standalone: node src/scripts/seedDemoData.js
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  seedDemoData(true);
}

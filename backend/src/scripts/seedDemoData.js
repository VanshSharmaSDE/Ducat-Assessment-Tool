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

const DEMO_ORG_NAME = 'Demo';
const DEMO_TECH_NAME = 'Demo';
const DEMO_BATCH_NAME = 'Demo';

const DEMO_FACULTY_EMAIL = 'faculty@demo.skillcodex.tech';
const DEMO_FACULTY_ID = 'FAC-DEMO-001';
const DEMO_FACULTY_PASSWORD = 'Faculty@123';

const DEMO_STUDENT_EMAIL = 'student@demo.skillcodex.tech';
const DEMO_STUDENT_ID = 'STU-DEMO-001';
const DEMO_STUDENT_PASSWORD = 'Student@123';

const DEMO_QUESTION_TITLE = 'Demo Question';
const DEMO_EXAM_TITLE = 'Demo Exam';

/**
 * Idempotently seeds ONE minimal demo set owned by a demo FACULTY account (NOT admin):
 * - 1 Demo Faculty login
 * - 1 Demo Organization, 1 Demo Technology, 1 Demo Batch (all named "Demo")
 * - 1 Demo Student login (createdBy the demo faculty)
 * - 1 Demo Coding Question with 2 TestCases (createdBy the demo faculty)
 * - 1 Demo Exam (createdBy the demo faculty, published & active)
 *
 * Safe to run on every backend restart: skips anything that already exists.
 */
export async function seedDemoData(exitOnComplete = false) {
  try {
    await connectDB();

    let createdCount = 0;

    // 1. Demo Faculty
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
        code: 'DEMO',
        description: 'Demo organization',
        createdBy: faculty._id,
        isActive: true,
      });
      createdCount += 1;
    }

    // 3. Demo Technology
    let tech = await Technology.findOne({ name: DEMO_TECH_NAME, organization: DEMO_ORG_NAME });
    if (!tech) {
      tech = await Technology.create({
        name: DEMO_TECH_NAME,
        organization: DEMO_ORG_NAME,
        description: 'Demo technology',
        createdBy: faculty._id,
        isActive: true,
      });
      createdCount += 1;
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
        department: 'Demo',
        description: 'Demo batch',
        createdBy: faculty._id,
        assignedFaculties: [faculty._id],
        isActive: true,
      });
      createdCount += 1;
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

    // 6. One Demo Coding Question (created BY the demo faculty, NOT admin)
    let question = await Question.findOne({ title: DEMO_QUESTION_TITLE, createdBy: faculty._id });
    if (!question) {
      const starterMap = new Map();
      for (const lang of SUPPORTED_LANGUAGES) {
        starterMap.set(lang, DEFAULT_STARTER_CODE[lang] || '');
      }
      question = await Question.create({
        title: DEMO_QUESTION_TITLE,
        description: 'Given two space-separated integers A and B, print their sum.',
        type: 'CODING',
        inputFormat: 'A single line containing two space-separated integers A and B.',
        outputFormat: 'Print a single integer representing A + B.',
        constraints: '-10^9 <= A, B <= 10^9',
        examples: [{ input: '3 7', output: '10', explanation: '3 + 7 equals 10.' }],
        difficulty: 'EASY',
        marks: 10,
        allowedLanguages: SUPPORTED_LANGUAGES,
        starterCode: starterMap,
        timeLimit: 2,
        memoryLimit: 256,
        comparisonMode: 'TRIMMED',
        createdBy: faculty._id,
      });
      await TestCase.insertMany([
        { questionId: question._id, input: '3 7\n', expectedOutput: '10', isHidden: false, marks: 5, order: 0 },
        { questionId: question._id, input: '10 20\n', expectedOutput: '30', isHidden: true, marks: 5, order: 1 },
      ]);
      createdCount += 1;
    }

    // 7. One Demo Exam (created BY the demo faculty, NOT admin)
    const existingExam = await Exam.findOne({ title: DEMO_EXAM_TITLE, createdBy: faculty._id });
    if (!existingExam) {
      const now = Date.now();
      await Exam.create({
        title: DEMO_EXAM_TITLE,
        description: 'Demo exam created by Demo Faculty.',
        duration: 30,
        startDate: new Date(now - 60 * 60 * 1000),
        endDate: new Date(now + 365 * 24 * 60 * 60 * 1000),
        totalMarks: 10,
        passingMarks: 4,
        difficulty: 'BEGINNER',
        status: 'ACTIVE',
        isPublished: true,
        isPractice: false,
        questions: [{ questionId: question._id, marks: 10, order: 0 }],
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

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  seedDemoData(true);
}

import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { START_TOUR_EVENT } from '../components/GuidedTour';
import {
  BookOpen,
  Search,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Terminal,
  Clock,
  ArrowRight,
  GraduationCap,
  Users,
  FileCheck2,
  Code2,
  CheckSquare,
  Layers,
  FolderTree,
  Award,
  Sparkles,
  Settings,
  ShieldCheck,
  MapPin,
  Laptop,
  FlaskConical,
  User,
} from 'lucide-react';

const STUDENT_FAQS = [
  {
    audience: 'STUDENT',
    category: 'Exam & Proctoring',
    question: 'What happens if my internet connection drops during an active exam?',
    answer:
      'Your code and answered MCQs are autosaved in real-time. If your connection temporarily drops, do NOT panic. Simply restore your network connection, refresh the browser window, and re-enter fullscreen mode before the countdown timer expires. Your session and saved progress will resume automatically.',
  },
  {
    audience: 'STUDENT',
    category: 'Exam & Proctoring',
    question: 'Why was my exam attempt marked as TERMINATED instead of FAIL?',
    answer:
      'An exam attempt is stamped as TERMINATED when the proctoring security system records violations exceeding the allowed limit (e.g. repeated tab switching, leaving fullscreen mode, opening developer tools) or when an administrator manually terminates the session. When terminated, the candidate is locked out immediately and the termination reason is logged permanently in the performance report.',
  },
  {
    audience: 'STUDENT',
    category: 'Exam & Proctoring',
    question: 'Can I retake an exam if I was terminated or faced a technical glitch?',
    answer:
      'Yes, but retakes require faculty or administrative authorization. Your faculty instructor can review your evaluation report and grant an "Allow Retake" permission. Once authorized, the assessment becomes active again in your Available Exams tab.',
  },
  {
    audience: 'STUDENT',
    category: 'Exam & Proctoring',
    question: 'Can I use a second monitor, external display, or split screens during the test?',
    answer:
      'No. Dual monitors and split-window configurations are strictly prohibited by proctoring rules. The exam must be taken in dedicated fullscreen mode on a single primary monitor. Moving your cursor or focus outside the exam window logs a proctoring violation.',
  },
  {
    audience: 'STUDENT',
    category: 'Exam & Proctoring',
    question: 'Can I take the exam on a mobile phone or tablet?',
    answer:
      'No. CodeAssess requires an interactive code editor, multi-language compilers, keyboard shortcuts, and secure fullscreen proctoring. A laptop or desktop computer with a display width of at least 1024px is mandatory.',
  },
  {
    audience: 'STUDENT',
    category: 'Code Execution & Grading',
    question: 'How are my coding solutions evaluated and graded?',
    answer:
      'When you submit a coding solution, it runs inside an isolated, secure Docker execution container. Your code is compiled and tested against both public sample test cases and hidden evaluation test cases. Points are awarded proportionally based on passed test cases and weightages.',
  },
  {
    audience: 'STUDENT',
    category: 'Code Execution & Grading',
    question: 'What is the difference between "Run Code" and "Submit Solution"?',
    answer:
      '"Run Code" runs your program against the visible sample test cases and allows testing with custom input. It does NOT finalize your score. "Submit Solution" permanently packages your code, tests it against all hidden validation suites in Docker, and records your score.',
  },
  {
    audience: 'STUDENT',
    category: 'Code Execution & Grading',
    question: 'What does "Time Limit Exceeded (TLE)" mean?',
    answer:
      'TLE occurs when your algorithm takes longer to run than the allocated time limit (typically 2 to 5 seconds). This usually indicates inefficient time complexity (e.g., O(N^2) instead of O(N log N)) or an infinite loop. Optimize your data structures and loops.',
  },
  {
    audience: 'STUDENT',
    category: 'Code Execution & Grading',
    question: 'Can I switch programming languages midway through solving a question?',
    answer:
      'Yes. You can select your preferred language (Python, Java, C, C++, JavaScript, or SQL) from the dropdown in the code editor. Each language keeps its own starter template. Be sure to test your code before switching questions.',
  },
  {
    audience: 'STUDENT',
    category: 'Dashboard & Navigation',
    question: 'Where can I review the code I wrote in previous examinations?',
    answer:
      'Navigate to "My Results" in the sidebar, select any completed exam, and scroll to the "Question-Wise Evaluation Breakdown". Click "View Code" next to any coding problem to see your exact submitted code and test case outcomes.',
  },
  {
    audience: 'STUDENT',
    category: 'Dashboard & Navigation',
    question: 'What does "Automated Docker Evaluation in Progress" mean on the results page?',
    answer:
      'Immediately after submitting, your attempt status becomes "EVALUATING". Worker queues dispatch your code to sandboxed Docker containers. The results page updates scores and test statuses automatically via real-time WebSockets as soon as evaluation finishes.',
  },
  {
    audience: 'STUDENT',
    category: 'Dashboard & Navigation',
    question: 'How do I update my profile picture or account credentials?',
    answer:
      'Go to the "Profile" tab in the left sidebar. You can upload a profile avatar, view your assigned batch, student ID/roll number, email, and performance stats. If your name or batch is incorrect, contact your department faculty.',
  },
];

const FACULTY_FAQS = [
  {
    audience: 'FACULTY',
    category: 'MCP & AI Assistant',
    question: 'Will ChatGPT or Claude ever publish an exam automatically to students?',
    answer:
      'No. All exams created through the Faculty MCP server are strictly forced to status: "DRAFT" and isPublished: false. You must review questions, test cases, marks, and batch targeting in /faculty/exams before publishing to students.',
  },
  {
    audience: 'FACULTY',
    category: 'MCP & AI Assistant',
    question: 'What is the difference between OAuth login and a manual MCP token?',
    answer:
      'With OAuth (recommended for ChatGPT & Claude.ai), you simply enter the MCP URL and sign in with your normal Faculty Email/ID and password — a revocable token is issued automatically. Manual tokens (sk_mcp_...) work well for local desktop tools like Cursor, VS Code, or Claude Code.',
  },
  {
    audience: 'FACULTY',
    category: 'MCP & AI Assistant',
    question: 'How do I disconnect ChatGPT or Claude if I no longer want it connected?',
    answer:
      'Go to Faculty Settings (/faculty/settings), scroll to "AI Assistant Connection (MCP)", and click "Revoke" next to the token. Access is revoked immediately and any future requests using that token are rejected.',
  },
  {
    audience: 'FACULTY',
    category: 'Exams & Grading',
    question: 'Can I reuse questions across multiple exams?',
    answer:
      'Yes. Both your Coding Question Bank and MCQ Question Bank are reusable. When using the Exam Wizard or MCP (via list_my_questions), you can attach existing questions to any new exam without duplicating them.',
  },
  {
    audience: 'FACULTY',
    category: 'Exams & Grading',
    question: 'How do I allow a student to retake a terminated or failed exam?',
    answer:
      'Open Student Results (/faculty/results), click on the student’s attempt to view their detailed report, and use the "Allow Retake" action. The exam will become available again on the student’s Available Exams page.',
  },
  {
    audience: 'FACULTY',
    category: 'Security',
    question: 'How does "Restrict Student Login to Laptop Screen Only" work?',
    answer:
      'Enable this toggle in Faculty Settings (/faculty/settings). When turned on, students created by or assigned to you must use a screen at least 1024px wide to sign in. Mobile and tablet logins are blocked automatically.',
  },
];

const STUDENT_ROUTE_MAP = [
  { label: 'Dashboard', path: '/dashboard', desc: 'Overview of upcoming exams, recent scores, and quick stats.', icon: ShieldCheck },
  { label: 'Available Exams', path: '/exams', desc: 'Scheduled exams assigned to your batch & technology track.', icon: FileCheck2 },
  { label: 'Practice Tests', path: '/practice', desc: 'Self-paced practice coding & MCQ exams without penalty.', icon: FlaskConical },
  { label: 'My Results', path: '/results', desc: 'Scores, pass/fail status, question breakdowns, submitted code, and PDF reports.', icon: Award },
  { label: 'Documentation', path: '/docs', desc: 'Complete exam instructions, proctoring rules, dashboard guide, and FAQ.', icon: BookOpen },
  { label: 'Profile', path: '/profile', desc: 'Avatar, student ID, batch info, and password management.', icon: User },
  { label: 'Settings', path: '/settings', desc: 'Light/Dark theme toggle and temporary session cache cleanup.', icon: Settings },
];

const FACULTY_ROUTE_MAP = [
  { label: 'My Dashboard', path: '/faculty', desc: 'Analytics overview of your exams, students, batches, and results.', icon: ShieldCheck },
  { label: 'My Examinations', path: '/faculty/exams', desc: 'Create, edit, publish, or manage draft/active exams using the Exam Wizard.', icon: FileCheck2 },
  { label: 'My Coding Bank', path: '/faculty/questions', desc: 'Create coding problems, starter code, examples, and public/hidden test cases.', icon: Code2 },
  { label: 'My MCQ Bank', path: '/faculty/mcq-questions', desc: 'Create and edit multiple-choice questions with options, answers, and explanations.', icon: CheckSquare },
  { label: 'My Students', path: '/faculty/users', desc: 'Add, edit, import/export, and manage students assigned to your batches.', icon: Users },
  { label: 'My Technologies', path: '/faculty/technologies', desc: 'View and manage technology tracks/specializations.', icon: Layers },
  { label: 'My Batches', path: '/faculty/batches', desc: 'Create and organize student cohorts/batches for targeted exams.', icon: FolderTree },
  { label: 'Student Results', path: '/faculty/results', desc: 'Inspect student attempts, violation logs, submitted code, exports, and retakes.', icon: Award },
  { label: 'Faculty Profile', path: '/faculty/profile', desc: 'Manage faculty details, avatar, and password.', icon: User },
  { label: 'Settings & MCP', path: '/faculty/settings', desc: 'Theme, laptop-only student login rule, and Claude/ChatGPT MCP connection.', icon: Settings },
  { label: 'Documentation', path: '/docs', desc: 'Unified Student + Faculty platform documentation and MCP guide.', icon: BookOpen },
];

const MCP_TOOLS = [
  { name: 'get_my_profile / get_my_dashboard_stats', desc: 'Profile, portal URLs, and full faculty analytics summary.' },
  { name: 'Technologies (CRUD)', desc: 'list_my_technologies, create_technology, update_technology, delete_technology (confirm required).' },
  { name: 'Batches (CRUD)', desc: 'list_my_batches, create_batch, update_batch, delete_batch (confirm required).' },
  { name: 'Students (CRUD)', desc: 'list_my_students, create_student, update_student, toggle_student_status (confirm), delete_student (confirm).' },
  { name: 'Questions & Test Cases', desc: 'list_my_questions, get_question_details, create/update MCQ & coding questions, add_test_cases, delete_question (confirm).' },
  { name: 'Exams (Full Lifecycle)', desc: 'list_my_exams, get_exam_details, create_draft_exam (requires tech + batch), update_exam, publish_exam (confirm), unpublish_exam (confirm), delete_exam (confirm).' },
  { name: 'Results & Retakes', desc: 'list_exam_results, get_result_details (with violation log), allow_student_retake (confirm required).' },
  { name: 'Security Settings', desc: 'update_laptop_restriction to enforce >= 1024px desktop/laptop logins for your students.' },
];

export default function DocsPage() {
  const { user } = useAuth();
  // Strict role-based authorization: ONLY FACULTY can see faculty documentation.
  // Students (USER) strictly see student-only content.
  const isFaculty = user?.role === 'FACULTY';

  const [searchQuery, setSearchQuery] = useState('');
  const [audienceFilter, setAudienceFilter] = useState(isFaculty ? 'ALL' : 'STUDENT'); // 'ALL' | 'FACULTY' | 'STUDENT'
  const [sectionTab, setSectionTab] = useState('ALL'); // 'ALL' | 'GUIDE' | 'RULES' | 'MCP' | 'FAQ'
  const [openFaqIndex, setOpenFaqIndex] = useState(null);

  const effectiveAudience = isFaculty ? audienceFilter : 'STUDENT';
  const showStudentDocs = effectiveAudience === 'ALL' || effectiveAudience === 'STUDENT';
  const showFacultyDocs = isFaculty && (effectiveAudience === 'ALL' || effectiveAudience === 'FACULTY');

  const availableFaqs = useMemo(() => {
    const base = isFaculty
      ? effectiveAudience === 'FACULTY'
        ? FACULTY_FAQS
        : effectiveAudience === 'STUDENT'
        ? STUDENT_FAQS
        : [...FACULTY_FAQS, ...STUDENT_FAQS]
      : STUDENT_FAQS;

    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [isFaculty, effectiveAudience, searchQuery]);

  const toggleFaq = (idx) => {
    setOpenFaqIndex(openFaqIndex === idx ? null : idx);
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
              Documentation
            </h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isFaculty
              ? 'Complete usage documentation for faculty workflows, AI (MCP) exam creation, student exam rules, and FAQs.'
              : 'Examination instructions, proctoring integrity policies, dashboard guide, and frequently asked questions.'}
          </p>
        </div>

        {/* Search + Tour Button */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            data-tour="docs-replay-tour"
            onClick={() => window.dispatchEvent(new CustomEvent(START_TOUR_EVENT))}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-[#4f6bf7]/25 transition-colors cursor-pointer shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Take Tour Again</span>
          </button>

          <div data-tour="docs-search" className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isFaculty ? 'Search docs, MCP, rules, FAQ...' : 'Search instructions or FAQ...'}
            className="w-full pl-10 pr-8 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#4f6bf7] shadow-sm transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            >
              ✕
            </button>
          )}
          </div>
        </div>
      </div>

      {/* Role Filter (Visible ONLY to Faculty) + Section Tabs */}
      <div data-tour="docs-tabs" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSectionTab('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              sectionTab === 'ALL'
                ? 'bg-[#4f6bf7] text-white shadow-sm shadow-[#4f6bf7]/25'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
            }`}
          >
            All Topics
          </button>
          <button
            onClick={() => setSectionTab('GUIDE')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              sectionTab === 'GUIDE'
                ? 'bg-[#4f6bf7] text-white shadow-sm shadow-[#4f6bf7]/25'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
            }`}
          >
            Navigation & Usage
          </button>
          {showStudentDocs && (
            <button
              onClick={() => setSectionTab('RULES')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                sectionTab === 'RULES'
                  ? 'bg-[#4f6bf7] text-white shadow-sm shadow-[#4f6bf7]/25'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
              }`}
            >
              Exam Rules & Proctoring
            </button>
          )}
          {showFacultyDocs && (
            <button
              onClick={() => setSectionTab('MCP')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                sectionTab === 'MCP'
                  ? 'bg-[#4f6bf7] text-white shadow-sm shadow-[#4f6bf7]/25'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
              }`}
            >
              MCP
            </button>
          )}
          <button
            onClick={() => setSectionTab('FAQ')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              sectionTab === 'FAQ'
                ? 'bg-[#4f6bf7] text-white shadow-sm shadow-[#4f6bf7]/25'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
            }`}
          >
            FAQ ({availableFaqs.length})
          </button>
        </div>

        {/* Audience Toggle - strictly Faculty only */}
        {isFaculty && (
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 self-start sm:self-center shrink-0">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'FACULTY', label: 'Faculty Only' },
              { id: 'STUDENT', label: 'Student View' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setAudienceFilter(opt.id);
                  if (opt.id === 'STUDENT' && sectionTab === 'MCP') setSectionTab('ALL');
                  if (opt.id === 'FACULTY' && sectionTab === 'RULES') setSectionTab('ALL');
                }}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                  audienceFilter === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ================================================================== */}
      {/* FACULTY-ONLY DOCUMENTATION (Never rendered for Students / USER)    */}
      {/* ================================================================== */}
      {showFacultyDocs && (sectionTab === 'ALL' || sectionTab === 'GUIDE') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                Faculty Portal — Where Everything Is
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Quick map of every section available inside your Faculty Control Center.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {FACULTY_ROUTE_MAP.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className="group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#4f6bf7]/50 shadow-sm hover:shadow-md transition-all space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#4f6bf7] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 group-hover:text-[#4f6bf7] transition-colors">
                        {item.label}
                      </h3>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">{item.path}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </Link>
              );
            })}
          </div>

          {/* Faculty Workflow Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4f6bf7]">Step 1</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100">Setup Technologies & Batches</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Create technology tracks in <strong>My Technologies</strong>, then create cohorts in <strong>My Batches</strong>. Add or import students in <strong>My Students</strong> and assign them to the right batch.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4f6bf7]">Step 2</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100">Build Question Banks</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Add coding problems with sample & hidden test cases in <strong>My Coding Bank</strong> (Java, Python, JS, C, C++, SQL) and multiple-choice questions in <strong>My MCQ Bank</strong> — or generate them via MCP.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4f6bf7]">Step 3</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100">Create, Publish & Review</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Use <strong>My Examinations → New Exam</strong> to configure duration, schedule, passing marks, violation limit, and target batches. After submission, review scores, code, and grant retakes in <strong>Student Results</strong>.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* FACULTY-ONLY: MCP / AI ASSISTANT GUIDE */}
      {showFacultyDocs && (sectionTab === 'ALL' || sectionTab === 'MCP') && (
        <section className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900/60 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <span>AI Assistant Integration (MCP) — ChatGPT & Claude</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Connect your own ChatGPT or Claude account to create MCQs, coding questions (with test cases), and DRAFT exams using natural language.
              </p>
            </div>
            <Link
              to="/faculty/settings"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 text-white text-xs font-semibold shrink-0 self-start sm:self-center"
            >
              <span>Open MCP Settings</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
              <p className="font-bold text-slate-800 dark:text-slate-100">1. OAuth Connection (Easiest)</p>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                In ChatGPT or Claude.ai custom MCP settings, paste the MCP server URL (e.g. <code className="font-mono text-[#4f6bf7]">https://api.skillcodex.tech/mcp</code>), leave Auth on <strong>OAuth</strong>, and sign in with your Faculty Email/ID & password.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
              <p className="font-bold text-slate-800 dark:text-slate-100">2. Token Connection (Desktop / CLI)</p>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                In <strong>Settings → AI Assistant Connection (MCP)</strong>, click <strong>Generate Token</strong> to get a revocable <code className="font-mono text-[#4f6bf7]">sk_mcp_...</code> token. Use it with Cursor, VS Code, Claude Code, or Antigravity.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
              <p className="font-bold text-slate-800 dark:text-slate-100">3. Draft-First Safety</p>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                AI can only access <strong>your own</strong> batches, technologies, and questions. Every exam created through MCP is forced to <strong>DRAFT</strong> so you always review and publish manually.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Available Faculty MCP Tools
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {MCP_TOOLS.map((tool) => (
                <div
                  key={tool.name}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-1"
                >
                  <code className="font-mono text-[11px] font-bold text-[#4f6bf7]">{tool.name}</code>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{tool.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-xs space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-blue-300">Example Prompt</p>
            <p className="font-mono text-[11px] leading-relaxed text-slate-200">
              &quot;Check my batches and technologies, then create a 45-minute intermediate JavaScript draft exam for my first batch starting tomorrow at 10 AM and ending at 12 PM. Include 5 MCQs (2 marks each) and 1 coding question on reversing an array (15 marks) with 1 sample and 2 hidden test cases.&quot;
            </p>
          </div>
        </section>
      )}

      {/* ================================================================== */}
      {/* STUDENT DOCUMENTATION (Visible to Students AND Faculty)            */}
      {/* ================================================================== */}
      {showStudentDocs && (sectionTab === 'ALL' || sectionTab === 'GUIDE') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                {isFaculty ? 'Student Portal — Where Everything Is' : 'Portal Navigation & Features'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isFaculty
                  ? 'Reference view of what students see and how they complete assessments.'
                  : 'Step-by-step guide to navigating your dashboard and completing exams.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {STUDENT_ROUTE_MAP.map((item) => {
              const Icon = item.icon;
              return isFaculty ? (
                <div
                  key={item.path}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">{item.label}</h3>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">{item.path}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ) : (
                <Link
                  key={item.path}
                  to={item.path}
                  className="group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#4f6bf7]/50 shadow-sm hover:shadow-md transition-all space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#4f6bf7] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 group-hover:text-[#4f6bf7] transition-colors">
                        {item.label}
                      </h3>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">{item.path}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </Link>
              );
            })}
          </div>

          {/* 4-Step Exam Walkthrough */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            {[
              {
                num: '01',
                tag: 'Before Exam',
                title: 'Find & Verify Exam',
                desc: 'Open Available Exams to see exams assigned to your batch, start time, duration, and question count. Click View Instructions to verify compatibility.',
              },
              {
                num: '02',
                tag: 'In Exam',
                title: 'Fullscreen Workspace',
                desc: 'Agree to proctoring terms and enter fullscreen. Use the left question palette to switch between MCQs and coding problems while tracking the timer.',
              },
              {
                num: '03',
                tag: 'Testing',
                title: 'Editor & Run Code',
                desc: 'Pick Python, Java, C++, C, JavaScript, or SQL. Click Run Code for sample/custom input testing, and Submit Solution for full Docker evaluation.',
              },
              {
                num: '04',
                tag: 'After Exam',
                title: 'Results & Code Review',
                desc: 'Visit My Results to check pass/fail status, percentage, test case breakdown, submitted code, and download PDF reports.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-[#4f6bf7] font-mono font-bold text-xs flex items-center justify-center">
                    {step.num}
                  </span>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">{step.tag}</span>
                </div>
                <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100">{step.title}</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* EXAM RULES & PROCTORING (Merged from StudentGuideFaqPage) */}
      {showStudentDocs && (sectionTab === 'ALL' || sectionTab === 'RULES') && (
        <>
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                Examination Instructions & Proctoring Policies
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Strict adherence to these rules is mandatory. Exceeding violation limits triggers automatic session termination.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <h3 className="font-bold text-base text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-[#4f6bf7]" />
                  <span>Laptop / Desktop Requirement</span>
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  All examinations must be taken on a physical laptop or desktop workstation with a display width of at least{' '}
                  <strong className="font-mono text-slate-800 dark:text-slate-100">1024px</strong>. Mobile phones and tablets are blocked by proctoring policies.
                </p>
                <ul className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5 pt-1">
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" /><span>Google Chrome, Edge, or Firefox</span></li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" /><span>Single primary monitor only</span></li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" /><span>Stable network connection</span></li>
                </ul>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <h3 className="font-bold text-base text-slate-800 dark:text-slate-100">
                  Fullscreen Lockdown & Anti-Switching
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  The exam immediately requests fullscreen upon start. The proctoring system listens for window blur, tab switching, minimizing, or exiting fullscreen mode.
                </p>
                <ul className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5 pt-1">
                  <li className="flex items-center gap-2"><AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" /><span>Alt+Tab / App switching triggers a violation</span></li>
                  <li className="flex items-center gap-2"><AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" /><span>Exiting fullscreen records an infraction</span></li>
                  <li className="flex items-center gap-2"><AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" /><span>Right-click & Developer Tools are blocked</span></li>
                </ul>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <h3 className="font-bold text-base text-slate-800 dark:text-slate-100">
                  Violation Limit & Instant Termination
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Each exam has a configured violation threshold (default 5). Exceeding it{' '}
                  <strong className="text-rose-600 dark:text-rose-400">INSTANTLY TERMINATES</strong> the attempt.
                </p>
                <ul className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5 pt-1">
                  <li className="flex items-center gap-2"><XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" /><span>Status permanently marked TERMINATED</span></li>
                  <li className="flex items-center gap-2"><XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" /><span>All code inputs locked immediately</span></li>
                  <li className="flex items-center gap-2"><XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" /><span>Violations logged in candidate report</span></li>
                </ul>
              </div>
            </div>
          </section>

          <section className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                Automated Docker Sandboxing & Scoring Engine
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Understand evaluation verdicts to avoid common submission errors.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" />PASSED (Full Marks)</span>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">Passed all sample and hidden validation test cases within memory and CPU limits.</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-amber-500" />PARTIAL (Weighted Score)</span>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">Passed a subset of test cases. Points are awarded proportionally.</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><XCircle className="w-4 h-4 text-rose-500" />WRONG ANSWER (0 Marks)</span>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">Output did not match expected output or formatting requirements.</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><Terminal className="w-4 h-4 text-purple-500" />COMPILE ERROR</span>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">Syntax or type error prevented compilation. Test with Run Code first.</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><Clock className="w-4 h-4 text-orange-500" />TIME LIMIT EXCEEDED (TLE)</span>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">Execution exceeded the time limit. Optimize loops or algorithm complexity.</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-red-500" />RUNTIME ERROR</span>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">Crash during execution (e.g., null pointer, index out of bounds, stack overflow, or OOM).</p>
              </div>
            </div>
          </section>
        </>
      )}

      {/* FAQ SECTION (Filtered strictly by role & search) */}
      {(sectionTab === 'ALL' || sectionTab === 'FAQ') && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
              Frequently Asked Questions ({availableFaqs.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any question below to expand its detailed answer.
            </p>
          </div>

          {availableFaqs.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500">
              <Search className="w-8 h-8 mx-auto text-slate-400 mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No matching docs or FAQs found</p>
              <p className="text-xs text-slate-400 mt-1">
                Try keywords like &quot;fullscreen&quot;, &quot;retake&quot;, &quot;TLE&quot;{isFaculty ? ', "MCP", or "draft"' : ', or "laptop"'}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {availableFaqs.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={`${faq.audience}-${idx}`}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs transition-all"
                  >
                    <button
                      onClick={() => toggleFaq(idx)}
                      className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        {isFaculty && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 border ${
                              faq.audience === 'FACULTY'
                                ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                                : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            }`}
                          >
                            {faq.audience}
                          </span>
                        )}
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#4f6bf7] shrink-0 border border-blue-200 dark:border-blue-800">
                          {faq.category}
                        </span>
                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">{faq.question}</h4>
                      </div>
                      <div className="shrink-0 text-slate-400">
                        {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 pt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Footer Quick Actions */}
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1">
          <h3 className="font-bold text-base text-slate-800 dark:text-slate-100">
            Need more help?
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl leading-relaxed">
            {isFaculty
              ? 'Contact your system administrator for organization, faculty account, or server configuration issues.'
              : 'Reach out directly to your assigned faculty instructor or campus examination coordinator with the timestamp and error code.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to={isFaculty ? '/faculty' : '/dashboard'}
            className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-xs transition-colors"
          >
            {isFaculty ? 'Faculty Dashboard' : 'Dashboard'}
          </Link>
          <Link
            to={isFaculty ? '/faculty/exams' : '/exams'}
            className="px-4 py-2.5 rounded-xl bg-[#4f6bf7] hover:bg-[#3b5bf6] text-white text-xs font-semibold shadow-sm shadow-[#4f6bf7]/25 transition-colors flex items-center gap-1.5"
          >
            <span>{isFaculty ? 'Manage Examinations' : 'Browse Available Exams'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

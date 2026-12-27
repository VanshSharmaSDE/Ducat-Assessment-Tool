import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Search,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Building2,
  GraduationCap,
  Users,
  FileCheck2,
  Code2,
  CheckSquare,
  Layers,
  FolderTree,
  Award,
  Settings,
  User,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Laptop,
  FlaskConical,
  ArrowRight,
  Terminal,
  Clock,
} from 'lucide-react';

const ADMIN_ROUTES = [
  { label: 'Overview Analytics', path: '/admin', desc: 'Executive dashboard with global KPIs, exams, candidates, organizations, and recent results.', icon: ShieldCheck },
  { label: 'Examinations', path: '/admin/exams', desc: 'Global exam manager: create, edit, publish, schedule, and target exams across orgs/batches.', icon: FileCheck2 },
  { label: 'Coding Questions', path: '/admin/questions', desc: 'Global coding question bank with starter code, examples, and public/hidden test cases.', icon: Code2 },
  { label: 'MCQ Question Bank', path: '/admin/mcq-questions', desc: 'Global multiple-choice question bank with options, answers, marks, and explanations.', icon: CheckSquare },
  { label: 'Candidates', path: '/admin/users', desc: 'Create, edit, bulk import/export, deactivate, and manage student accounts across orgs.', icon: Users },
  { label: 'Technologies', path: '/admin/technologies', desc: 'Manage technology tracks/specializations scoped per organization.', icon: Layers },
  { label: 'Batches', path: '/admin/batches', desc: 'Manage student cohorts/batches and assign faculty instructors.', icon: FolderTree },
  { label: 'Organizations', path: '/admin/organizations', desc: 'Admin-only: create and manage colleges, departments, and institutional partners.', icon: Building2 },
  { label: 'Faculty Management', path: '/admin/faculty', desc: 'Admin-only: create, manage, activate/deactivate faculty accounts and org assignments.', icon: GraduationCap },
  { label: 'Results & Reports', path: '/admin/results', desc: 'Global results, violation logs, submitted code inspection, exports, and retake approvals.', icon: Award },
  { label: 'Admin Profile', path: '/admin/profile', desc: 'Manage administrator avatar, contact details, and password.', icon: User },
  { label: 'Settings', path: '/admin/settings', desc: 'Theme preference, student laptop login enforcement, and session cache.', icon: Settings },
  { label: 'Documentation', path: '/admin/docs', desc: 'Complete platform reference covering Admin, Faculty, MCP, and Student portals.', icon: BookOpen },
];

const FACULTY_ROUTES = [
  { label: 'Faculty Dashboard', path: '/faculty', desc: 'Faculty analytics scoped to their own exams, students, and batches.' },
  { label: 'My Examinations', path: '/faculty/exams', desc: 'Create, edit, and publish exams assigned to faculty batches.' },
  { label: 'My Coding Bank', path: '/faculty/questions', desc: 'Faculty-owned coding problems & Docker test cases.' },
  { label: 'My MCQ Bank', path: '/faculty/mcq-questions', desc: 'Faculty-owned MCQ question bank.' },
  { label: 'My Students', path: '/faculty/users', desc: 'Students created by or assigned to the faculty member.' },
  { label: 'My Technologies', path: '/faculty/technologies', desc: 'Technologies in the faculty member’s organization.' },
  { label: 'My Batches', path: '/faculty/batches', desc: 'Batches created by or assigned to the faculty member.' },
  { label: 'Student Results', path: '/faculty/results', desc: 'Results, submitted code, violation dossiers, and retake permissions.' },
  { label: 'Settings & MCP', path: '/faculty/settings', desc: 'Theme, laptop-only rule, and ChatGPT/Claude MCP connection.' },
  { label: 'Documentation', path: '/docs', desc: 'Unified Faculty + Student docs (students see only student content).' },
];

const STUDENT_ROUTES = [
  { label: 'Student Dashboard', path: '/dashboard', desc: 'Overview of upcoming exams, recent scores, and quick stats.' },
  { label: 'Available Exams', path: '/exams', desc: 'Scheduled exams assigned to the student’s batch/technology.' },
  { label: 'Practice Tests', path: '/practice', desc: 'Self-paced practice coding & MCQ exams.' },
  { label: 'My Results', path: '/results', desc: 'Scores, pass/fail outcomes, code review, and PDF reports.' },
  { label: 'Documentation', path: '/docs', desc: 'Student-only instructions, proctoring rules, and FAQs.' },
  { label: 'Profile & Settings', path: '/profile, /settings', desc: 'Avatar, batch info, theme preference, and cache cleanup.' },
];

const ACCESS_MATRIX = [
  { feature: 'Portal App & Port', admin: 'admin-frontend (5174)', faculty: 'faculty-frontend (5175)', student: 'student-frontend (5173)' },
  { feature: 'Organizations Management', admin: true, faculty: false, student: false },
  { feature: 'Faculty Management', admin: true, faculty: false, student: false },
  { feature: 'Create / Edit / Publish Exams', admin: 'Global', faculty: 'Own / Assigned', student: false },
  { feature: 'Coding & MCQ Question Banks', admin: 'Global', faculty: 'Own Bank', student: false },
  { feature: 'Manage Students & Batches', admin: 'Global', faculty: 'Own / Assigned', student: false },
  { feature: 'View Results & Grant Retakes', admin: 'Global', faculty: 'Own Students', student: 'Own Results Only' },
  { feature: 'Take Exams & Practice Tests', admin: 'Preview', faculty: 'Preview', student: true },
  { feature: 'AI Assistant MCP (ChatGPT / Claude)', admin: false, faculty: true, student: false },
  { feature: 'Documentation Access', admin: 'All (Admin + Faculty + Student)', faculty: 'Faculty + Student', student: 'Student Only' },
];

const MCP_TOOLS = [
  'get_my_profile',
  'get_my_dashboard_stats',
  'technologies (CRUD)',
  'batches (CRUD)',
  'students (CRUD + status)',
  'questions & test cases (CRUD)',
  'create_draft_exam / update_exam',
  'publish_exam / unpublish_exam (confirm)',
  'delete_exam (confirm)',
  'results & allow_student_retake (confirm)',
  'update_laptop_restriction',
];

const ADMIN_FAQS = [
  {
    category: 'Architecture',
    question: 'Why are Admin, Faculty, and Student in three separate React apps?',
    answer:
      'Each role is isolated in its own standalone frontend for security and simplicity: admin-frontend (port 5174) allows ADMIN only, faculty-frontend (port 5175) allows FACULTY only, and student-frontend (port 5173) allows USER (students) only. All three connect to the same Express backend API (port 5000).',
  },
  {
    category: 'Security',
    question: 'Can a student see Faculty or Admin documentation?',
    answer:
      'No. In the Student/Faculty app (/docs), students strictly receive student-only instructions, exam rules, dashboard navigation, and student FAQs. Faculty documentation and MCP setup are only rendered for FACULTY accounts. Admin-only documentation lives exclusively inside admin-frontend (/admin/docs).',
  },
  {
    category: 'MCP / AI',
    question: 'How does the Faculty MCP server stay safe?',
    answer:
      'The /mcp endpoint and /api/mcp-tokens routes strictly require role === "FACULTY". Tokens are stored as SHA-256 hashes (revocable anytime from /faculty/settings). OAuth 2.0 + PKCE is also supported for ChatGPT & Claude.ai. Every exam created through MCP is forced to DRAFT and isPublished: false.',
  },
  {
    category: 'Operations',
    question: 'How do I authorize a retake for a terminated or failed student?',
    answer:
      'Open Results & Reports (/admin/results), select the student attempt, review the violation log and termination reason, and click "Allow Retake". The exam becomes available again on the student’s Available Exams tab.',
  },
  {
    category: 'Grading',
    question: 'How are coding submissions evaluated?',
    answer:
      'Submissions are dispatched to isolated Docker execution containers and tested against public sample and hidden test cases. Scores are calculated from passed test case weightages and streamed to the UI in real time via WebSockets.',
  },
];

function renderMatrixCell(val) {
  if (val === true) return <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />;
  if (val === false) return <XCircle className="w-4 h-4 text-slate-300 dark:text-slate-600 mx-auto" />;
  return <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{val}</span>;
}

export default function DocsPage() {
  const [activeTab, setActiveTab] = useState('ALL'); // ALL | MAP | ADMIN | FACULTY | STUDENT | FAQ
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaq, setOpenFaq] = useState(null);

  const filteredFaqs = useMemo(() => {
    if (!searchQuery.trim()) return ADMIN_FAQS;
    const q = searchQuery.toLowerCase();
    return ADMIN_FAQS.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
              Platform Documentation
            </h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Complete usage guide covering where everything lives across Admin, Faculty (including MCP), and Student portals.
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search documentation & FAQ..."
            className="w-full pl-10 pr-8 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#4f6bf7] shadow-sm"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'ALL', label: 'All Sections' },
          { id: 'MAP', label: 'Where Everything Is' },
          { id: 'ADMIN', label: 'Admin Guide' },
          { id: 'FACULTY', label: 'Faculty & MCP Guide' },
          { id: 'STUDENT', label: 'Student Guide & Rules' },
          { id: 'FAQ', label: `FAQ (${filteredFaqs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#4f6bf7] text-white shadow-sm shadow-[#4f6bf7]/25'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ARCHITECTURE & ACCESS MATRIX */}
      {(activeTab === 'ALL' || activeTab === 'MAP') && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
            System Architecture & Role Access Matrix
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5">
              <span className="text-[10px] font-mono font-bold uppercase text-[#4f6bf7]">admin-frontend • :5174</span>
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Admin Portal</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Standalone React app strictly for <strong className="text-slate-700 dark:text-slate-200">ADMIN</strong> accounts. Full control over organizations, faculty, global exams, banks, candidates, and reports.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5">
              <span className="text-[10px] font-mono font-bold uppercase text-purple-600 dark:text-purple-400">faculty-frontend • :5175</span>
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Faculty Portal</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Standalone React app strictly for <strong className="text-slate-700 dark:text-slate-200">FACULTY</strong> accounts. Manages exams, coding/MCQ banks, batches, results, and MCP AI integration.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5">
              <span className="text-[10px] font-mono font-bold uppercase text-sky-600 dark:text-sky-400">student-frontend • :5173</span>
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Student Portal</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Standalone React app strictly for <strong className="text-slate-700 dark:text-slate-200">USER</strong> students. Takes scheduled/practice exams, views results, and reads student-only docs.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5">
              <span className="text-[10px] font-mono font-bold uppercase text-emerald-600 dark:text-emerald-400">backend • :5000 (/api & /mcp)</span>
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">API, Docker Engine & MCP</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Express + MongoDB + Socket.IO + Docker sandbox evaluation workers, plus the Faculty-only Remote MCP server (<code className="font-mono">POST /mcp</code> & OAuth 2.0 discovery).
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-bold">Feature / Area</th>
                  <th className="py-3 px-4 font-bold text-center">Admin</th>
                  <th className="py-3 px-4 font-bold text-center">Faculty</th>
                  <th className="py-3 px-4 font-bold text-center">Student</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {ACCESS_MATRIX.map((row) => (
                  <tr key={row.feature} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-100">{row.feature}</td>
                    <td className="py-3 px-4 text-center">{renderMatrixCell(row.admin)}</td>
                    <td className="py-3 px-4 text-center">{renderMatrixCell(row.faculty)}</td>
                    <td className="py-3 px-4 text-center">{renderMatrixCell(row.student)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ADMIN GUIDE */}
      {(activeTab === 'ALL' || activeTab === 'MAP' || activeTab === 'ADMIN') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                Admin Portal — Routes & Usage
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click any card to jump directly to that section in this Admin app.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ADMIN_ROUTES.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className="group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#4f6bf7]/50 shadow-sm hover:shadow-md transition-all space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#4f6bf7] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 group-hover:text-[#4f6bf7] truncate">
                        {item.label}
                      </h3>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{item.path}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* FACULTY & MCP GUIDE */}
      {(activeTab === 'ALL' || activeTab === 'MAP' || activeTab === 'FACULTY') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                Faculty Portal & AI Assistant (MCP) Reference
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Standalone app: <code className="font-mono">faculty-frontend</code> (port <code className="font-mono">5175</code>) under <code className="font-mono">/faculty/*</code>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {FACULTY_ROUTES.map((item) => (
              <div
                key={item.path}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">{item.label}</h3>
                  <span className="text-[10px] font-mono text-purple-600 dark:text-purple-400">{item.path}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* MCP Summary Card */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-purple-200/80 dark:border-purple-900/60 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#4f6bf7]" />
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">
                Faculty MCP Server (ChatGPT / Claude Integration)
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Backend exposes <code className="font-mono text-[#4f6bf7]">POST /mcp</code> (Streamable HTTP, stateless), OAuth 2.0 + PKCE + Dynamic Client Registration (<code className="font-mono">/.well-known/oauth-authorization-server</code>, <code className="font-mono">/oauth/authorize</code>, <code className="font-mono">/oauth/token</code>), and revocable token management at <code className="font-mono">/api/mcp-tokens</code>. Restricted strictly to <strong>FACULTY</strong> users; every exam created is saved as <strong>DRAFT</strong>.
            </p>
            <div className="flex flex-wrap gap-2">
              {MCP_TOOLS.map((t) => (
                <code
                  key={t}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-semibold text-[#4f6bf7]"
                >
                  {t}
                </code>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* STUDENT GUIDE & RULES */}
      {(activeTab === 'ALL' || activeTab === 'MAP' || activeTab === 'STUDENT') && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                Student Portal & Proctoring Rules Reference
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Standalone app: <code className="font-mono">student-frontend</code> (port <code className="font-mono">5173</code>). Students see only student-related docs at <code className="font-mono">/docs</code>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {STUDENT_ROUTES.map((item) => (
              <div
                key={item.label}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">{item.label}</h3>
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">{item.path}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5">
              <p className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Laptop className="w-4 h-4 text-[#4f6bf7]" />
                <span>Hardware & Single Monitor</span>
              </p>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Minimum 1024px desktop/laptop display, single primary monitor, modern browser (Chrome, Edge, Firefox), and stable internet connection.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5">
              <p className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>Proctoring & Termination</span>
              </p>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Fullscreen lockdown blocks right-click/DevTools and logs tab switches, window blur, and fullscreen exits. Exceeding maxViolations instantly terminates the attempt.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5">
              <p className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-purple-500" />
                <span>Docker Evaluation Verdicts</span>
              </p>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Supports Java, Python, JavaScript, C, C++, and SQL. Verdicts: PASSED, PARTIAL, WRONG ANSWER, COMPILE ERROR, TLE, and RUNTIME ERROR.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      {(activeTab === 'ALL' || activeTab === 'FAQ') && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
            Admin FAQ ({filteredFaqs.length})
          </h2>
          <div className="space-y-3">
            {filteredFaqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#4f6bf7] border border-blue-200 dark:border-blue-800">
                        {faq.category}
                      </span>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">{faq.question}</h4>
                    </div>
                    {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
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
        </section>
      )}

      {/* Quick Footer */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Need to inspect live data or take action? Jump directly to Analytics or Examinations.
        </p>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/admin"
            className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Overview Analytics
          </Link>
          <Link
            to="/admin/exams"
            className="px-4 py-2 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <span>Examinations</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

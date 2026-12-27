import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowRight } from 'lucide-react';
import PublicLayout, { PARENT_LINKS } from '../components/PublicLayout';
import heroIllustration from '../assets/landing-hero.jpg';

const STEPS = [
  {
    num: '01',
    title: 'Sign in with your assigned credentials',
    body: 'Use the Student ID or email provided by your department to open your dashboard and view assessments assigned to your batch.',
  },
  {
    num: '02',
    title: 'Review rules and enter fullscreen',
    body: 'Every exam opens an instructions checklist first. Confirm your laptop setup, enter fullscreen mode, and answer MCQs or coding problems at your own pace.',
  },
  {
    num: '03',
    title: 'Submit for automated evaluation',
    body: 'Your code is compiled and tested in isolated Docker containers. Scores, test case outcomes, submitted code, and PDF reports appear in My Results.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const isStudentLoggedIn = Boolean(user && user.role === 'USER');

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 sm:px-10 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-6">

            <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-extrabold tracking-tight leading-[1.12] text-slate-900 dark:text-white">
              Online coding tests and exam portal.
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
              Official assessment portal for ShapeMySkills Pvt. Ltd. Sign in to take scheduled programming exams, practice sets, and review your evaluated results.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={isStudentLoggedIn ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-[#4f6bf7]/25 transition-colors"
              >
                <span>{isStudentLoggedIn ? 'Open Dashboard' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={PARENT_LINKS.courses}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:border-[#4f6bf7]/50 text-slate-700 dark:text-slate-200 text-sm font-semibold shadow-sm transition-colors"
              >
                Explore Courses
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 flex justify-center lg:justify-end">
            <div className="w-full max-w-[820px] bg-white rounded-2xl overflow-hidden dark:p-2 dark:border dark:border-slate-200">
              <img
                src={heroIllustration}
                alt="Isometric coding and online assessment illustration"
                className="w-full h-auto object-contain scale-[1.06] sm:scale-[1.08]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Facts Strip */}
      <section className="border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-9 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">6 Languages</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Java, Python, JS, C, C++, and SQL</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Docker Sandbox</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Isolated compile &amp; runtime checks</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Fullscreen Mode</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Tab-switch &amp; focus monitoring</p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">PDF Reports</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Downloadable question breakdowns</p>
          </div>
        </div>
      </section>

      {/* Platform Overview Rows */}
      <section className="max-w-7xl mx-auto px-6 sm:px-10 py-20 space-y-12">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-mono font-bold uppercase tracking-widest text-[#4f6bf7]">
            Platform Overview
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Everything required to complete an exam cleanly.
          </h2>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          <div className="py-9 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-4">
              <p className="text-xs font-mono font-semibold text-slate-400 mb-2">01 / WORKSPACE</p>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                Focused coding &amp; MCQ environment
              </h3>
            </div>
            <div className="md:col-span-8 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed space-y-3">
              <p>
                Work inside a split-screen workspace powered by the Monaco editor with syntax highlighting, starter templates, and a question palette to jump between coding and MCQ questions.
              </p>
              <Link to="/languages" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4f6bf7] hover:underline">
                <span>View supported languages</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="py-9 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-4">
              <p className="text-xs font-mono font-semibold text-slate-400 mb-2">02 / EVALUATION</p>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                Deterministic Docker test execution
              </h3>
            </div>
            <div className="md:col-span-8 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed space-y-3">
              <p>
                Every submission runs inside an isolated container with strict CPU and memory limits against visible sample cases and hidden grading suites, returning clear verdicts and weighted marks.
              </p>
              <Link to="/about" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4f6bf7] hover:underline">
                <span>Learn more about CodeAssess</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="py-9 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-4">
              <p className="text-xs font-mono font-semibold text-slate-400 mb-2">03 / INTEGRITY</p>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                Transparent proctoring &amp; exam rules
              </h3>
            </div>
            <div className="md:col-span-8 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed space-y-3">
              <p>
                Exams run in dedicated fullscreen mode on a single laptop or desktop monitor. Tab switches and fullscreen exits are logged clearly against each exam’s violation threshold.
              </p>
              <Link to="/rules" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4f6bf7] hover:underline">
                <span>Read complete exam rules</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-6 sm:px-10 pb-20 space-y-10">
        <div className="max-w-xl space-y-2">
          <p className="text-xs font-mono font-bold uppercase tracking-widest text-[#4f6bf7]">
            How It Works
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Three straightforward steps.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {STEPS.map((step) => (
            <div key={step.num} className="pt-6 border-t-2 border-[#4f6bf7] space-y-3">
              <span className="text-sm font-mono font-bold text-[#4f6bf7]">{step.num}</span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">{step.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Solid Brand CTA */}
      <section className="max-w-7xl mx-auto px-6 sm:px-10 pb-20">
        <div className="rounded-2xl bg-[#4f6bf7] text-white px-8 py-12 sm:px-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Ready to start or explore courses?
            </h2>
            <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
              Sign in to take scheduled exams, or visit ShapeMySkills Pvt. Ltd. to explore IT training courses and contact our team.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to={isStudentLoggedIn ? '/dashboard' : '/login'}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#4f6bf7] hover:bg-blue-50 text-sm font-semibold shadow-sm transition-colors"
            >
              <span>{isStudentLoggedIn ? 'Go to Dashboard' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={PARENT_LINKS.contact}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl border border-white/40 hover:bg-white/10 text-white text-sm font-semibold transition-colors"
            >
              Contact Us
            </a>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

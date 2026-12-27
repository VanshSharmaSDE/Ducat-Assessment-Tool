import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import PublicLayout from '../components/PublicLayout';

const VERDICTS = [
  { name: 'PASSED', desc: 'Your code passed all sample and hidden test cases within time and memory limits.' },
  { name: 'PARTIAL', desc: 'Your solution passed a subset of test cases. Marks are awarded proportionally.' },
  { name: 'WRONG ANSWER', desc: 'Your output did not match the expected output or formatting.' },
  { name: 'COMPILE ERROR', desc: 'Syntax or type errors prevented compilation. Test with Run Code before submitting.' },
  { name: 'TIME LIMIT EXCEEDED', desc: 'Execution exceeded the allowed time limit. Optimize loops or algorithm complexity.' },
  { name: 'RUNTIME ERROR', desc: 'Execution crashed due to null access, out-of-bounds index, stack overflow, or OOM.' },
];

export default function ExamRulesPage() {
  return (
    <PublicLayout>
      <section className="max-w-7xl mx-auto px-6 sm:px-10 py-16 lg:py-20 space-y-14">
        <div className="max-w-2xl space-y-4">
          <p className="text-xs font-mono font-bold uppercase tracking-widest text-[#4f6bf7]">
            Exam Rules &amp; Integrity
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.12] text-slate-900 dark:text-white">
            Know the rules before you start.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            Every scheduled examination uses fullscreen proctoring to ensure a fair experience for all candidates.
          </p>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          <div className="py-9 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4">
              <p className="text-xs font-mono font-semibold text-slate-400 mb-1.5">RULE 01</p>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Laptop or Desktop Required</h2>
            </div>
            <p className="md:col-span-8 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Use a laptop or desktop with a display width of at least 1024px on a single primary monitor. Dual monitors, split windows, mobile phones, and tablets are not permitted during examinations. Use Chrome, Edge, or Firefox.
            </p>
          </div>

          <div className="py-9 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4">
              <p className="text-xs font-mono font-semibold text-slate-400 mb-1.5">RULE 02</p>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Stay in Fullscreen Mode</h2>
            </div>
            <p className="md:col-span-8 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Exams launch in dedicated fullscreen mode. Switching tabs (Alt+Tab), minimizing the browser, opening developer tools, or moving focus away from the exam window records a proctoring violation.
            </p>
          </div>

          <div className="py-9 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4">
              <p className="text-xs font-mono font-semibold text-slate-400 mb-1.5">RULE 03</p>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Violation Threshold &amp; Termination</h2>
            </div>
            <p className="md:col-span-8 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Each exam has a configured maximum violation limit. Exceeding it terminates the attempt immediately, locks all answers, and permanently logs the termination reason in the performance report.
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Automated Evaluation Verdicts
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {VERDICTS.map((v) => (
              <div key={v.name} className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <p className="text-xs font-mono font-bold text-[#4f6bf7]">{v.name}</p>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-8">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Ready to test your setup in a practice assessment?
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-[#4f6bf7]/25 transition-colors"
          >
            <span>Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}

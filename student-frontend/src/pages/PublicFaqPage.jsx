import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import PublicLayout, { PARENT_LINKS } from '../components/PublicLayout';

const FAQS = [
  {
    q: 'What device do I need to take an examination?',
    a: 'You need a laptop or desktop computer with a screen width of at least 1024px, a single primary monitor, and a modern browser (Google Chrome, Edge, or Firefox). Mobile phones and tablets are not supported for exams.',
  },
  {
    q: 'What happens if my internet disconnects during an exam?',
    a: 'Your code and selected answers are saved automatically. Restore your internet connection, reload the browser, and re-enter fullscreen before the countdown timer ends to continue from where you left off.',
  },
  {
    q: 'Can I test my code before submitting?',
    a: 'Yes, when enabled by your exam settings. Use Run Code to test against visible sample cases or custom input. Clicking Submit Solution runs your final code against all hidden evaluation test cases.',
  },
  {
    q: 'Are practice tests available before real exams?',
    a: 'Yes. After signing in, open Practice Tests to get comfortable with the code editor, language templates, and test runner before any scheduled examination.',
  },
  {
    q: 'Can I retake an exam if I faced a technical issue?',
    a: 'Retakes require approval from your instructor or exam coordinator. Contact your department with your Student ID and the exam title so they can review your attempt report.',
  },
  {
    q: 'How can I contact ShapeMySkills or explore courses?',
    a: 'Visit our official parent website at shapemyskills.in to browse courses, check programs, or speak with our support team.',
  },
];

export default function PublicFaqPage() {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <PublicLayout>
      <section className="max-w-4xl mx-auto px-6 sm:px-10 py-16 lg:py-20 space-y-12">
        <div className="space-y-4">
          <p className="text-xs font-mono font-bold uppercase tracking-widest text-[#4f6bf7]">
            Frequently Asked Questions
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.12] text-slate-900 dark:text-white">
            Answers to common questions.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            Everything you need to know before signing in and taking your first assessment.
          </p>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer"
                >
                  <span className="text-[15px] font-semibold text-slate-900 dark:text-white">
                    {item.q}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Need more help or want to explore courses?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Visit ShapeMySkills Pvt. Ltd. — our official parent website — to contact support or browse IT training courses.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href={PARENT_LINKS.contact}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-[#4f6bf7]/25 transition-colors"
            >
              <span>Contact Us</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href={PARENT_LINKS.courses}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#4f6bf7]/50 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors"
            >
              Explore Courses
            </a>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import PublicLayout, { PARENT_LINKS } from '../components/PublicLayout';

export default function AboutPage() {
  return (
    <PublicLayout>
      <section className="max-w-7xl mx-auto px-6 sm:px-10 py-16 lg:py-20 space-y-14">
        <div className="max-w-2xl space-y-4">
          <p className="text-xs font-mono font-bold uppercase tracking-widest text-[#4f6bf7]">
            About CodeAssess
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.12] text-slate-900 dark:text-white">
            Built for practical, reliable IT skill assessment.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            CodeAssess is the assessment platform of ShapeMySkills Pvt. Ltd. It gives learners a consistent, fair environment to demonstrate real programming skills across scheduled exams and self-paced practice sessions.
          </p>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          <div className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Why we built it</h2>
            </div>
            <p className="md:col-span-8 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Evaluating programming skills requires more than multiple-choice quizzes. CodeAssess combines MCQ assessments with live code execution in isolated Docker containers, ensuring every learner is graded accurately on working logic and edge cases.
            </p>
          </div>

          <div className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">How evaluation stays fair</h2>
            </div>
            <p className="md:col-span-8 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Every submission executes inside a resource-limited sandbox with strict time and memory thresholds. Combined with fullscreen proctoring and transparent violation logging, results remain credible and verifiable.
            </p>
          </div>

          <div className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Part of ShapeMySkills Pvt. Ltd.</h2>
            </div>
            <div className="md:col-span-8 space-y-4 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              <p>
                Looking to enroll in industry-focused IT training, AI, Full Stack, Data Science, Cloud, or Java courses? Visit our parent site to browse programs or get in touch with our team.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={PARENT_LINKS.courses}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-[#4f6bf7]/25 transition-colors"
                >
                  <span>Explore Courses at ShapeMySkills</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href={PARENT_LINKS.contact}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#4f6bf7]/50 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors"
                >
                  Contact Us
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Already enrolled with a Student ID?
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

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import PublicLayout, { PARENT_LINKS } from '../components/PublicLayout';

const LANGUAGE_DETAILS = [
  {
    name: 'Java',
    env: 'JDK Sandboxed Runtime',
    entry: 'public class Main { public static void main(String[] args) ... }',
    notes: 'Ideal for OOP, data structures, and algorithm problems. Read stdin using Scanner or BufferedReader.',
  },
  {
    name: 'Python',
    env: 'Python 3 Runtime',
    entry: 'Standard stdin / stdout execution',
    notes: 'Great for concise problem solving, dictionaries, sets, recursion, and string manipulation.',
  },
  {
    name: 'JavaScript',
    env: 'Node.js Runtime',
    entry: 'Standard stdin / stdout execution',
    notes: 'Use fs.readFileSync(0, "utf8") or starter template helpers for clean input parsing.',
  },
  {
    name: 'C',
    env: 'GCC Compiler',
    entry: 'int main() { ... return 0; }',
    notes: 'Fast compiled execution with strict memory limits. Double-check array bounds and buffer sizes.',
  },
  {
    name: 'C++',
    env: 'G++ Compiler (STL)',
    entry: 'int main() { ... return 0; }',
    notes: 'Full STL support including vector, map, unordered_map, set, sort, and priority_queue.',
  },
  {
    name: 'SQL',
    env: 'Isolated SQL Sandbox',
    entry: 'Standard SELECT / JOIN / GROUP BY queries',
    notes: 'Queries are validated against pre-seeded structured tables and expected result sets.',
  },
];

export default function LanguagesPage() {
  return (
    <PublicLayout>
      <section className="max-w-7xl mx-auto px-6 sm:px-10 py-16 lg:py-20 space-y-12">
        <div className="max-w-2xl space-y-4">
          <p className="text-xs font-mono font-bold uppercase tracking-widest text-[#4f6bf7]">
            Supported Languages
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.12] text-slate-900 dark:text-white">
            Six languages, isolated execution.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            Every supported language runs inside its own dedicated Docker container with consistent CPU, memory, and timeout limits.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {LANGUAGE_DETAILS.map((lang) => (
            <div
              key={lang.name}
              className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{lang.name}</h2>
                <span className="text-xs font-mono text-[#4f6bf7] font-semibold">{lang.env}</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{lang.notes}</p>
              <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300">
                {lang.entry}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Want to master these languages?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Explore structured classroom and online IT training programs at ShapeMySkills Pvt. Ltd.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href={PARENT_LINKS.courses}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-[#4f6bf7]/25 transition-colors"
            >
              <span>Explore Courses</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <Link
              to="/login"
              className="inline-flex items-center px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#4f6bf7]/50 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

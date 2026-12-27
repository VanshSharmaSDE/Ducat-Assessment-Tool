import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ArrowRight, Sun, Moon, Menu, X } from 'lucide-react';
import logo from '../assets/logo.jpeg';

export const PARENT_SITE_URL = 'https://shapemyskills.in/';
export const PARENT_LINKS = {
  home: 'https://shapemyskills.in/',
  courses: 'https://shapemyskills.in/courses/',
  about: 'https://shapemyskills.in/about-us/',
  contact: 'https://shapemyskills.in/contact-us/',
  partners: 'https://shapemyskills.in/partners/',
  services: 'https://shapemyskills.in/services/',
  blog: 'https://shapemyskills.in/blog/',
};

const NAV_LINKS = [
  { label: 'Home', to: '/', end: true },
  { label: 'About', to: '/about' },
  { label: 'Languages', to: '/languages' },
  { label: 'Exam Rules', to: '/rules' },
  { label: 'FAQ', to: '/help' },
];

export default function PublicLayout({ children }) {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const isStudentLoggedIn = Boolean(user && user.role === 'USER');

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Shared Public Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 h-20 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <div className="w-[135px] sm:w-[150px] bg-white rounded-lg p-0.5">
              <img src={logo} alt="ShapeMySkills Pvt. Ltd." className="w-full h-auto object-contain rounded-md" />
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-[15px] font-medium text-slate-600 dark:text-slate-300">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  isActive
                    ? 'text-[#4f6bf7] font-semibold'
                    : 'hover:text-[#4f6bf7] transition-colors'
                }
              >
                {item.label}
              </NavLink>
            ))}
            <a
              href={PARENT_LINKS.courses}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#4f6bf7] transition-colors"
            >
              Courses
            </a>
            <a
              href={PARENT_LINKS.contact}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#4f6bf7] transition-colors"
            >
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${isDark ? 'Light' : 'Dark'} Mode`}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              to={isStudentLoggedIn ? '/dashboard' : '/login'}
              className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm shadow-[#4f6bf7]/25 transition-colors"
            >
              <span>{isStudentLoggedIn ? 'Dashboard' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-6 py-4 space-y-3 text-sm font-medium">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `block py-1.5 ${isActive ? 'text-[#4f6bf7] font-semibold' : 'text-slate-700 dark:text-slate-300'}`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <a
              href={PARENT_LINKS.courses}
              target="_blank"
              rel="noopener noreferrer"
              className="block py-1.5 text-slate-700 dark:text-slate-300"
            >
              Courses
            </a>
            <a
              href={PARENT_LINKS.contact}
              target="_blank"
              rel="noopener noreferrer"
              className="block py-1.5 text-slate-700 dark:text-slate-300"
            >
              Contact Us
            </a>
            <Link
              to={isStudentLoggedIn ? '/dashboard' : '/login'}
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center justify-center gap-2 w-full mt-2 px-5 py-2.5 rounded-xl bg-[#4f6bf7] text-white text-sm font-semibold"
            >
              <span>{isStudentLoggedIn ? 'Dashboard' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Shared Public Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-2.5 sm:col-span-2">
            <p className="text-lg font-extrabold text-slate-900 dark:text-white">CodeAssess</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm leading-relaxed">
              The official online coding and assessment platform powered by{' '}
              <a
                href={PARENT_SITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#4f6bf7] font-semibold hover:underline"
              >
                ShapeMySkills Pvt. Ltd.
              </a>
              .
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-500 pt-1">
              &copy; 2024–2026 SkillCodex • ShapeMySkills Pvt. Ltd. All rights reserved.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-bold text-slate-900 dark:text-white">Platform</p>
            <div className="flex flex-col space-y-2 text-slate-600 dark:text-slate-400">
              <Link to="/" className="hover:text-[#4f6bf7] transition-colors">Home</Link>
              <Link to="/about" className="hover:text-[#4f6bf7] transition-colors">About</Link>
              <Link to="/languages" className="hover:text-[#4f6bf7] transition-colors">Languages</Link>
              <Link to="/rules" className="hover:text-[#4f6bf7] transition-colors">Exam Rules</Link>
              <Link to="/help" className="hover:text-[#4f6bf7] transition-colors">FAQ</Link>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-bold text-slate-900 dark:text-white">ShapeMySkills</p>
            <div className="flex flex-col space-y-2 text-slate-600 dark:text-slate-400">
              <a href={PARENT_LINKS.courses} target="_blank" rel="noopener noreferrer" className="hover:text-[#4f6bf7] transition-colors">
                Courses
              </a>
              <a href={PARENT_LINKS.about} target="_blank" rel="noopener noreferrer" className="hover:text-[#4f6bf7] transition-colors">
                About Us
              </a>
              <a href={PARENT_LINKS.services} target="_blank" rel="noopener noreferrer" className="hover:text-[#4f6bf7] transition-colors">
                Services
              </a>
              <a href={PARENT_LINKS.partners} target="_blank" rel="noopener noreferrer" className="hover:text-[#4f6bf7] transition-colors">
                Partners
              </a>
              <a href={PARENT_LINKS.blog} target="_blank" rel="noopener noreferrer" className="hover:text-[#4f6bf7] transition-colors">
                Blog
              </a>
              <a href={PARENT_LINKS.contact} target="_blank" rel="noopener noreferrer" className="hover:text-[#4f6bf7] transition-colors">
                Contact Us
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

import React, { useState, useEffect, useCallback, useLayoutEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  BookOpen,
  FlaskConical,
  Award,
  FileText,
  Settings,
  TrendingUp,
  Zap,
  Calendar,
  Search,
  CheckCircle2,
  X,
  ArrowRight,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';

const STUDENT_TOUR_STEPS = [
  // --- DASHBOARD ---
  {
    title: 'Dashboard',
    route: '/dashboard',
    selector: 'aside a[href="/dashboard"]',
    placement: 'right',
    icon: LayoutDashboard,
    description:
      'Welcome to your Student Portal! Let’s walk through the key parts of your Dashboard first.',
  },
  {
    title: 'Quick Action Bar',
    route: '/dashboard',
    selector: '[data-tour="student-quick-actions"]',
    placement: 'bottom',
    icon: Zap,
    description:
      'Jump straight to Active Exams, Practice Tests, Past Results, or Documentation in one click.',
  },
  {
    title: 'Performance Metrics',
    route: '/dashboard',
    selector: '[data-tour="student-metrics"]',
    placement: 'bottom',
    icon: TrendingUp,
    description:
      'Monitor your available exams, completed tests, average score, and highest score at a glance.',
  },
  {
    title: 'Scheduled Assessments',
    route: '/dashboard',
    selector: '[data-tour="student-scheduled-exams"]',
    placement: 'top',
    icon: Calendar,
    description:
      'Your active and upcoming exams show up here with start/end times, duration, and quick Start buttons.',
  },
  {
    title: 'Recent Attempts',
    route: '/dashboard',
    selector: '[data-tour="student-recent-attempts"]',
    placement: 'top',
    icon: Award,
    description:
      'Your latest evaluated exams and practice attempts appear here with PASS/FAIL badges and scores.',
  },

  // --- AVAILABLE EXAMS ---
  {
    title: 'Available Exams',
    route: '/exams',
    selector: 'aside a[href="/exams"]',
    placement: 'right',
    icon: BookOpen,
    description:
      'All exams assigned to your batch live here. Let’s see how to find and take an exam.',
  },
  {
    title: 'Search & Status Filters',
    route: '/exams',
    selector: '[data-tour="student-exams-filters"]',
    placement: 'bottom',
    icon: Search,
    description:
      'Search by title or filter by Active Now, Upcoming, Completed, or Expired assessments.',
  },
  {
    title: 'Exam Cards — How to Take an Exam',
    route: '/exams',
    selector: '[data-tour="student-exams-grid"]',
    placement: 'top',
    icon: BookOpen,
    description:
      'Each card shows difficulty, duration, marks, and schedule. Click "Review Instructions & Start" on an active exam to review rules before entering fullscreen.',
    tip: 'Never switch tabs or exit fullscreen during a live exam.',
  },

  // --- PRACTICE TESTS ---
  {
    title: 'Practice Tests',
    route: '/practice',
    selector: 'aside a[href="/practice"]',
    placement: 'right',
    icon: FlaskConical,
    description:
      'Practice coding and MCQs safely before a real exam — with up to 2 attempts per day.',
  },
  {
    title: 'Filter Practice Tests',
    route: '/practice',
    selector: '[data-tour="student-practice-filters"]',
    placement: 'bottom',
    icon: Search,
    description:
      'Search by topic or filter by Beginner, Intermediate, or Advanced difficulty.',
  },
  {
    title: 'Practice Cards & Daily Limit',
    route: '/practice',
    selector: '[data-tour="student-practice-grid"]',
    placement: 'top',
    icon: FlaskConical,
    description:
      'Click "Start Practice Test" to preview the exam instructions screen first. On the next step we’ll safely preview that second screen (without starting the exam!).',
  },
  {
    title: 'Pre-Exam Instructions Screen (Preview)',
    previewLinkFromPrev: 'a[href*="/instructions"]',
    route: '/practice',
    selector: 'main h1, main button',
    placement: 'bottom',
    icon: CheckCircle2,
    description:
      'Every exam opens this instructions screen FIRST so you can verify rules, duration, and laptop requirements before actually starting.',
    tip: 'We did NOT start the exam — you can safely continue the tour!',
  },

  // --- RESULTS ---
  {
    title: 'My Results',
    route: '/results',
    selector: 'aside a[href="/results"]',
    placement: 'right',
    icon: Award,
    description:
      'Review all your completed exams and practice results here.',
  },
  {
    title: 'Result Cards & Full Report',
    route: '/results',
    selector: '[data-tour="student-results-grid"]',
    placement: 'top',
    icon: Award,
    description:
      'Each card shows PASS/FAIL/TERMINATED status, final score, and percentage. Click "Inspect Full Report" to see question-wise breakdown, submitted code, and PDF download.',
  },
  {
    title: 'Result Report Preview',
    previewLinkFromPrev: '[data-tour="student-results-grid"] a[href^="/results/"]',
    route: '/results',
    selector: 'main h1, main',
    placement: 'bottom',
    icon: CheckCircle2,
    description:
      'Inside a report you can inspect your score, question-by-question outcomes, exact submitted code, and download a PDF copy.',
  },

  // --- DOCS ---
  {
    title: 'Documentation',
    route: '/docs',
    selector: 'aside a[href="/docs"]',
    placement: 'right',
    icon: FileText,
    description:
      'All exam rules, proctoring guidelines, Docker verdicts, and FAQs live in one searchable place.',
  },
  {
    title: 'Search Docs & FAQ',
    route: '/docs',
    selector: '[data-tour="docs-search"]',
    placement: 'bottom',
    icon: Search,
    description:
      'Quickly search instructions or FAQ answers (try "fullscreen", "TLE", "retake", or "laptop").',
  },
  {
    title: 'Topic Tabs',
    route: '/docs',
    selector: '[data-tour="docs-tabs"]',
    placement: 'bottom',
    icon: FileText,
    description:
      'Switch between All Topics, Navigation & Usage, Exam Rules & Proctoring, and FAQ.',
  },
  {
    title: 'Take Tour Again',
    route: '/docs',
    selector: '[data-tour="docs-replay-tour"]',
    placement: 'bottom',
    icon: Sparkles,
    description:
      'Click this button anytime to replay this complete guided tour from the beginning.',
  },

  // --- SETTINGS ---
  {
    title: 'Settings',
    route: '/settings',
    selector: 'aside a[href="/settings"]',
    placement: 'right',
    icon: Settings,
    description:
      'Toggle Light/Dark mode, clear temporary session cache, or jump to Profile to update your avatar and password.',
    tip: 'You’re all set — good luck with your exams!',
  },
];

export const START_TOUR_EVENT = 'codeassess:start-guided-tour';

const CARD_WIDTH = 340;
const CARD_HEIGHT_EST = 230;
const PADDING = 6;
const GAP = 16;

function findFirstVisible(selector) {
  if (!selector || typeof document === 'undefined') return null;
  const parts = selector.split(',').map((s) => s.trim());
  for (const part of parts) {
    const el = document.querySelector(part);
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return el;
    }
  }
  return null;
}

function computePositions(selector, preferred = 'right') {
  const el = findFirstVisible(selector);
  if (!el) return null;

  const rect = el.getBoundingClientRect();
  if (rect.right < 0 || rect.left > window.innerWidth) return null;

  const spotlight = {
    top: Math.max(4, rect.top - PADDING),
    left: Math.max(4, rect.left - PADDING),
    width: Math.min(rect.width + PADDING * 2, window.innerWidth - 8),
    height: Math.min(rect.height + PADDING * 2, Math.max(120, window.innerHeight - 16)),
  };

  let placement = preferred;
  const spaceRight = window.innerWidth - (spotlight.left + spotlight.width);
  const spaceBottom = window.innerHeight - (spotlight.top + spotlight.height);
  const spaceTop = spotlight.top;

  if (placement === 'right' && spaceRight < CARD_WIDTH + GAP + 16) {
    placement = spaceBottom >= CARD_HEIGHT_EST + GAP ? 'bottom' : 'top';
  } else if (placement === 'bottom' && spaceBottom < CARD_HEIGHT_EST + GAP + 16) {
    placement = spaceTop >= CARD_HEIGHT_EST + GAP ? 'top' : 'bottom';
  } else if (placement === 'top' && spaceTop < CARD_HEIGHT_EST + GAP + 16) {
    placement = spaceBottom >= CARD_HEIGHT_EST + GAP ? 'bottom' : 'top';
  }

  let cardTop = 16;
  let cardLeft = 16;
  let arrowStyle = {};
  let arrowClass = '';

  if (placement === 'right') {
    const maxTop = Math.max(16, window.innerHeight - CARD_HEIGHT_EST - 16);
    cardTop = Math.min(Math.max(16, spotlight.top + spotlight.height / 2 - 64), maxTop);
    cardLeft = Math.min(spotlight.left + spotlight.width + GAP, window.innerWidth - CARD_WIDTH - 16);
    const arrowTop = Math.min(
      Math.max(20, spotlight.top + spotlight.height / 2 - cardTop - 8),
      CARD_HEIGHT_EST - 36
    );
    arrowStyle = { top: arrowTop };
    arrowClass = '-left-2 border-l border-b';
  } else if (placement === 'top') {
    cardTop = Math.max(16, spotlight.top - CARD_HEIGHT_EST - GAP);
    cardLeft = Math.min(
      Math.max(16, spotlight.left + spotlight.width / 2 - CARD_WIDTH / 2),
      window.innerWidth - CARD_WIDTH - 16
    );
    const arrowLeft = Math.min(
      Math.max(24, spotlight.left + spotlight.width / 2 - cardLeft - 8),
      CARD_WIDTH - 32
    );
    arrowStyle = { left: arrowLeft };
    arrowClass = '-bottom-2 border-r border-b';
  } else {
    cardTop = Math.min(
      spotlight.top + spotlight.height + GAP,
      Math.max(16, window.innerHeight - CARD_HEIGHT_EST - 16)
    );
    cardLeft = Math.min(
      Math.max(16, spotlight.left + spotlight.width / 2 - CARD_WIDTH / 2),
      window.innerWidth - CARD_WIDTH - 16
    );
    const arrowLeft = Math.min(
      Math.max(24, spotlight.left + spotlight.width / 2 - cardLeft - 8),
      CARD_WIDTH - 32
    );
    arrowStyle = { left: arrowLeft };
    arrowClass = '-top-2 border-l border-t';
  }

  return { spotlight, cardTop, cardLeft, arrowStyle, arrowClass };
}

export default function GuidedTour() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const storageKey = user?._id
    ? `codeassess_student_tour_done_${user._id}`
    : 'codeassess_student_tour_done';

  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [pos, setPos] = useState(null);

  useEffect(() => {
    if (!user || user.role !== 'USER') return;
    try {
      const done = localStorage.getItem(storageKey);
      if (!done) {
        setStepIndex(0);
        setIsOpen(true);
      }
    } catch {
      // ignore
    }
  }, [user, storageKey]);

  const startTour = useCallback(() => {
    setStepIndex(0);
    setIsOpen(true);
    navigate(STUDENT_TOUR_STEPS[0].route);
  }, [navigate]);

  useEffect(() => {
    window.addEventListener(START_TOUR_EVENT, startTour);
    return () => window.removeEventListener(START_TOUR_EVENT, startTour);
  }, [startTour]);

  const updatePosition = useCallback(() => {
    if (!isOpen) return;
    const step = STUDENT_TOUR_STEPS[stepIndex];
    const el = findFirstVisible(step?.selector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setPos(computePositions(step?.selector, step?.placement));
  }, [isOpen, stepIndex]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const t1 = setTimeout(updatePosition, 160);
    const t2 = setTimeout(updatePosition, 500);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, stepIndex, updatePosition]);

  const closeAndMarkDone = useCallback(() => {
    try {
      localStorage.setItem(storageKey, 'true');
    } catch {
      // ignore
    }
    setIsOpen(false);
  }, [storageKey]);

  if (!isOpen || !user || user.role !== 'USER') return null;

  const step = STUDENT_TOUR_STEPS[stepIndex];
  const Icon = step.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STUDENT_TOUR_STEPS.length - 1;

  const goToStep = (targetIdx) => {
    const nextStep = STUDENT_TOUR_STEPS[targetIdx];
    if (nextStep.previewLinkFromPrev) {
      const link = document.querySelector(nextStep.previewLinkFromPrev);
      const href = link?.getAttribute('href');
      if (href) {
        setStepIndex(targetIdx);
        navigate(href);
        return;
      }
      // If no exam/result exists yet to preview, gracefully jump to the following step
      const fallbackIdx = targetIdx < STUDENT_TOUR_STEPS.length - 1 ? targetIdx + 1 : targetIdx;
      const fallbackStep = STUDENT_TOUR_STEPS[fallbackIdx];
      setStepIndex(fallbackIdx);
      navigate(fallbackStep.route);
      return;
    }
    setStepIndex(targetIdx);
    if (nextStep.route !== step.route) navigate(nextStep.route);
  };

  const handleNext = () => {
    if (isLast) {
      closeAndMarkDone();
      return;
    }
    goToStep(stepIndex + 1);
  };

  const handleBack = () => {
    if (isFirst) return;
    let prevIdx = stepIndex - 1;
    if (STUDENT_TOUR_STEPS[prevIdx].previewLinkFromPrev) {
      prevIdx = Math.max(0, prevIdx - 1);
    }
    const prevStep = STUDENT_TOUR_STEPS[prevIdx];
    setStepIndex(prevIdx);
    if (prevStep.route !== step.route) navigate(prevStep.route);
  };

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none">
      {pos?.spotlight ? (
        <div
          className="fixed rounded-2xl pointer-events-none transition-all duration-300 ease-out ring-2 ring-[#4f6bf7]"
          style={{
            top: pos.spotlight.top,
            left: pos.spotlight.left,
            width: pos.spotlight.width,
            height: pos.spotlight.height,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.5)',
          }}
        />
      ) : (
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px] pointer-events-auto"
          onClick={closeAndMarkDone}
        />
      )}

      {pos?.spotlight && (
        <div className="fixed inset-0 pointer-events-auto" onClick={closeAndMarkDone} />
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Student Portal Guided Tour"
        style={
          pos
            ? { position: 'fixed', top: pos.cardTop, left: pos.cardLeft, width: CARD_WIDTH }
            : {
                position: 'fixed',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: 'min(92vw, 360px)',
              }
        }
        className="pointer-events-auto z-[101] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl shadow-slate-900/30 dark:shadow-black/70 transition-all duration-300 ease-out"
      >
        {pos && (
          <div
            style={pos.arrowStyle}
            className={`absolute w-4 h-4 rotate-45 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 transition-all duration-300 ease-out ${pos.arrowClass}`}
          />
        )}

        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#4f6bf7] border border-blue-200/70 dark:border-blue-800 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#4f6bf7] flex items-center gap-1">
                  Step {stepIndex + 1} of {STUDENT_TOUR_STEPS.length}
                </span>
                <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 leading-tight">
                  {step.title}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={closeAndMarkDone}
              title="Skip tour"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {step.description}
          </p>

          {step.tip && (
            <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-bold text-slate-700 dark:text-slate-200">Tip: </span>
              {step.tip}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={closeAndMarkDone}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Skip
            </button>

            <div className="flex items-center gap-1.5">
              {!isFirst && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-[#4f6bf7]/25 cursor-pointer"
              >
                <span>{isLast ? 'Finish' : 'Next'}</span>
                {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

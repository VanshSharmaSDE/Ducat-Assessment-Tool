import React, { useState, useEffect, useCallback, useLayoutEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Layers,
  FolderTree,
  HelpCircle,
  CheckSquare,
  FileCheck2,
  Users,
  Award,
  Settings,
  FileText,
  Zap,
  BarChart3,
  X,
  ArrowRight,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';

const FACULTY_TOUR_STEPS = [
  {
    title: 'My Dashboard',
    route: '/faculty',
    selector: 'aside a[href="/faculty"]',
    placement: 'right',
    icon: LayoutDashboard,
    description:
      'Start at your Faculty Command Center! Let’s highlight the key features on this page first.',
  },
  {
    title: 'Quick Actions',
    route: '/faculty',
    selector: '[data-tour="faculty-header-actions"]',
    placement: 'bottom',
    icon: Zap,
    description:
      'Jump straight to Results & Reports or click Create Exam to launch the Exam Wizard anytime.',
  },
  {
    title: 'KPI Overview Cards',
    route: '/faculty',
    selector: '[data-tour="faculty-kpi-grid"]',
    placement: 'bottom',
    icon: BarChart3,
    description:
      'Live counts of your candidates, active exams, attempts, code runs, technologies, and batches. Every card is clickable.',
  },
  {
    title: 'My Technologies',
    route: '/faculty/technologies',
    selector: 'aside a[href="/faculty/technologies"]',
    placement: 'right',
    icon: Layers,
    description:
      'Create technology tracks (JavaScript, Python, Java, etc.) first. Both a Technology and a Batch are required for exams.',
  },
  {
    title: 'My Batches',
    route: '/faculty/batches',
    selector: 'aside a[href="/faculty/batches"]',
    placement: 'right',
    icon: FolderTree,
    description:
      'Organize students into cohorts/batches under each technology so exams reach the right group.',
  },
  {
    title: 'My Coding Bank',
    route: '/faculty/questions',
    selector: 'aside a[href="/faculty/questions"]',
    placement: 'right',
    icon: HelpCircle,
    description:
      'Create reusable coding problems with starter code, examples, and public/hidden Docker test cases.',
  },
  {
    title: 'My MCQ Bank',
    route: '/faculty/mcq-questions',
    selector: 'aside a[href="/faculty/mcq-questions"]',
    placement: 'right',
    icon: CheckSquare,
    description:
      'Build reusable multiple-choice questions with options, correct answer index, marks, and explanations.',
  },
  {
    title: 'My Examinations',
    route: '/faculty/exams',
    selector: 'aside a[href="/faculty/exams"]',
    placement: 'right',
    icon: FileCheck2,
    description:
      'Schedule exams, set duration, passing marks, proctoring violation limits, and publish to batches.',
  },
  {
    title: 'My Students',
    route: '/faculty/users',
    selector: 'aside a[href="/faculty/users"]',
    placement: 'right',
    icon: Users,
    description:
      'Add, edit, bulk import/export, and manage student accounts assigned to your batches.',
  },
  {
    title: 'Student Results',
    route: '/faculty/results',
    selector: 'aside a[href="/faculty/results"]',
    placement: 'right',
    icon: Award,
    description:
      'Inspect scores, submitted code, violation logs, export reports, and grant official retakes.',
  },
  {
    title: 'Settings',
    route: '/faculty/settings',
    selector: 'aside a[href="/faculty/settings"]',
    placement: 'right',
    icon: Settings,
    description:
      'Configure theme, laptop-only student login rules, and your AI Assistant (MCP) connection.',
  },
  {
    title: 'AI Assistant (MCP)',
    route: '/faculty/settings',
    selector: '[data-tour="faculty-mcp-card"]',
    placement: 'top',
    icon: Sparkles,
    description:
      'Connect ChatGPT or Claude via OAuth or a revocable token to create exams, questions, batches, and manage everything by chat.',
    tip: 'Crucial actions like publish/delete always ask for confirmation first.',
  },
  {
    title: 'Documentation',
    route: '/docs',
    selector: 'aside a[href="/docs"]',
    placement: 'right',
    icon: FileText,
    description:
      'Complete Faculty + Student docs, MCP tool references, and FAQs all in one place.',
  },
  {
    title: 'Search Docs & FAQ',
    route: '/docs',
    selector: '[data-tour="docs-search"]',
    placement: 'bottom',
    icon: FileText,
    description:
      'Quickly search any faculty workflow, MCP tool, exam rule, or FAQ answer.',
  },
  {
    title: 'Topic & Role Tabs',
    route: '/docs',
    selector: '[data-tour="docs-tabs"]',
    placement: 'bottom',
    icon: Layers,
    description:
      'Switch between All Topics, Navigation, AI Assistant (MCP), Exam Rules, and toggle All / Faculty Only / Student View.',
  },
  {
    title: 'Replay Tour Anytime',
    route: '/docs',
    selector: '[data-tour="docs-replay-tour"]',
    placement: 'bottom',
    icon: Sparkles,
    description:
      'Click "Take Tour Again" anytime inside Documentation to restart this walkthrough.',
  },
];

export const START_TOUR_EVENT = 'codeassess:start-guided-tour';

const CARD_WIDTH = 340;
const CARD_HEIGHT_EST = 225;
const PADDING = 6;
const GAP = 16;

function computePositions(selector, preferred = 'right') {
  if (!selector || typeof window === 'undefined') return null;
  const el = document.querySelector(selector);
  if (!el) return null;

  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  if (rect.right < 0 || rect.left > window.innerWidth) return null;

  const spotlight = {
    top: Math.max(4, rect.top - PADDING),
    left: Math.max(4, rect.left - PADDING),
    width: Math.min(rect.width + PADDING * 2, window.innerWidth - 8),
    height: rect.height + PADDING * 2,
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

  return { spotlight, cardTop, cardLeft, arrowStyle, arrowClass, placement };
}

export default function GuidedTour() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const storageKey = user?._id
    ? `codeassess_faculty_tour_done_${user._id}`
    : 'codeassess_faculty_tour_done';

  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [pos, setPos] = useState(null);

  useEffect(() => {
    if (!user || user.role !== 'FACULTY') return;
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
    navigate(FACULTY_TOUR_STEPS[0].route);
  }, [navigate]);

  useEffect(() => {
    window.addEventListener(START_TOUR_EVENT, startTour);
    return () => window.removeEventListener(START_TOUR_EVENT, startTour);
  }, [startTour]);

  const updatePosition = useCallback(() => {
    if (!isOpen) return;
    const step = FACULTY_TOUR_STEPS[stepIndex];
    const el = step?.selector ? document.querySelector(step.selector) : null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setPos(computePositions(step?.selector, step?.placement));
  }, [isOpen, stepIndex]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const t1 = setTimeout(updatePosition, 150);
    const t2 = setTimeout(updatePosition, 450);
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

  if (!isOpen || !user || user.role !== 'FACULTY') return null;

  const step = FACULTY_TOUR_STEPS[stepIndex];
  const Icon = step.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === FACULTY_TOUR_STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      closeAndMarkDone();
      return;
    }
    const nextIdx = stepIndex + 1;
    const nextRoute = FACULTY_TOUR_STEPS[nextIdx].route;
    setStepIndex(nextIdx);
    if (nextRoute !== step.route) navigate(nextRoute);
  };

  const handleBack = () => {
    if (isFirst) return;
    const prevIdx = stepIndex - 1;
    const prevRoute = FACULTY_TOUR_STEPS[prevIdx].route;
    setStepIndex(prevIdx);
    if (prevRoute !== step.route) navigate(prevRoute);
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
        aria-label="Faculty Portal Guided Tour"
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
                  Step {stepIndex + 1} of {FACULTY_TOUR_STEPS.length}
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

import React, { useState } from 'react';
import api from '../api/axios';
import {
  AlertTriangle,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

const PURGE_ACTIONS = [
  {
    target: 'exams',
    label: 'Delete All Exams',
    impact: 'Permanently removes every exam, along with all related attempts, submissions, and results.',
  },
  {
    target: 'questions',
    label: 'Delete All Questions',
    impact: 'Permanently removes all coding questions, MCQs, and test cases from the question bank.',
  },
  {
    target: 'technologies',
    label: 'Delete All Technologies',
    impact: 'Permanently removes every technology track across all organizations.',
  },
  {
    target: 'batches',
    label: 'Delete All Batches',
    impact: 'Permanently removes every student batch across all organizations.',
  },
  {
    target: 'organizations',
    label: 'Delete All Organizations',
    impact: 'Permanently removes every organization record.',
  },
  {
    target: 'students',
    label: 'Delete All Students',
    impact: 'Permanently removes all student accounts and their exam attempts, submissions, and results.',
  },
  {
    target: 'faculty',
    label: 'Delete All Faculty',
    impact: 'Permanently removes all faculty accounts and revokes their MCP tokens.',
  },
  {
    target: 'results',
    label: 'Delete All Results',
    impact: 'Permanently removes all exam attempts, submissions, execution jobs, and result records.',
  },
];

const DELETE_ALL_ACTION = {
  target: 'all',
  label: 'Delete ALL Platform Data',
  impact:
    'Permanently wipes ALL exams, questions, test cases, technologies, batches, organizations, students, faculty, results, submissions, and MCP tokens. Admin accounts are preserved so you stay signed in.',
};

export default function AdminDangerZoneCard() {
  const [selected, setSelected] = useState(null); // { target, label, impact }
  const [step, setStep] = useState(0); // 0 = closed, 1 = first confirm, 2 = final DELETE confirm
  const [confirmInput, setConfirmInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success'|'error', message }

  const openConfirm = (action) => {
    setSelected(action);
    setStep(1);
    setConfirmInput('');
    setFeedback(null);
  };

  const closeModal = () => {
    if (busy) return;
    setStep(0);
    setSelected(null);
    setConfirmInput('');
  };

  const handleFinalDelete = async () => {
    if (!selected || confirmInput.trim().toUpperCase() !== 'DELETE') return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.delete(`/admin/purge/${selected.target}`, {
        data: { confirmStep: 2, confirmText: 'DELETE' },
      });
      const counts = res.data?.data?.deleted || {};
      const summary = Object.entries(counts)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      setFeedback({
        type: 'success',
        message: `${res.data?.message || 'Deleted successfully.'}${summary ? ` (${summary})` : ''}`,
      });
      closeModal();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to delete data. Please try again.',
      });
      closeModal();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
      <div className="px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Bulk Data Deletion
          </h2>
        </div>
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          Admin Only • 2-Step Confirmation
        </span>
      </div>

      <div className="p-6 space-y-5">
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
          Permanently clear specific collections or wipe all platform data. Every action requires <strong>two separate confirmations</strong> (including typing <code className="font-mono font-bold text-slate-800 dark:text-slate-100">DELETE</code>) and cannot be undone.
        </p>

        {feedback && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PURGE_ACTIONS.map((action) => (
            <button
              key={action.target}
              type="button"
              onClick={() => openConfirm(action)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>{action.label}</span>
            </button>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Delete All Platform Data
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Removes everything except Admin accounts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openConfirm(DELETE_ALL_ACTION)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete ALL Data</span>
          </button>
        </div>
      </div>

      {/* 2-Step Confirmation Modal */}
      {step > 0 && selected && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                  Confirmation {step} of 2
                </h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={busy}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <p className="text-sm font-bold text-rose-700 dark:text-rose-400">
                  {selected.label}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selected.impact}
                </p>
              </div>

              {step === 1 ? (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                  First check: Are you sure you want to proceed to final confirmation? This action cannot be undone.
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Final check: Type <code className="font-mono font-bold text-rose-600">DELETE</code> to confirm permanent deletion:
                  </label>
                  <input
                    type="text"
                    value={confirmInput}
                    onChange={(e) => setConfirmInput(e.target.value)}
                    placeholder="Type DELETE"
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                {step === 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Yes, Continue (1/2)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFinalDelete}
                    disabled={busy || confirmInput.trim().toUpperCase() !== 'DELETE'}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
                  >
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{busy ? 'Deleting...' : 'Permanently Delete'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

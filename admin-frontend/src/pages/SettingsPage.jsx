import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import AdminDangerZoneCard from '../components/AdminDangerZoneCard';
import AdminFacultyMcpCard from '../components/AdminFacultyMcpCard';
import {
  Sun,
  Moon,
  CheckCircle2,
  Laptop,
  Check,
  ChevronRight,
  Trash2,
} from 'lucide-react';

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const [saveStatus, setSaveStatus] = useState(null); // 'saving' | 'saved' | 'saved_laptop' | null
  const [laptopOnly, setLaptopOnly] = useState(Boolean(user?.restrictStudentLaptopOnly));
  const [togglingLaptop, setTogglingLaptop] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);

  useEffect(() => {
    if (user?.restrictStudentLaptopOnly !== undefined) {
      setLaptopOnly(Boolean(user.restrictStudentLaptopOnly));
    }
  }, [user?.restrictStudentLaptopOnly]);

  const handleToggleLaptopOnly = async () => {
    const nextValue = !laptopOnly;
    setTogglingLaptop(true);
    setSaveStatus('saving');
    try {
      await api.put('/users/student-restrictions', {
        restrictStudentLaptopOnly: nextValue,
      });
      setLaptopOnly(nextValue);
      if (updateUser) {
        updateUser({ restrictStudentLaptopOnly: nextValue });
      }
      setSaveStatus('saved_laptop');
      setTimeout(() => {
        setSaveStatus(null);
      }, 2500);
    } catch (err) {
      console.error('Failed to update student login restrictions', err);
      setLaptopOnly(laptopOnly);
    } finally {
      setTogglingLaptop(false);
    }
  };

  const handleSelectTheme = async (newTheme) => {
    if (newTheme === theme) return;
    setSaveStatus('saving');
    await setTheme(newTheme);
    setSaveStatus('saved');
    setTimeout(() => {
      setSaveStatus(null);
    }, 2500);
  };

  const handleClearCache = () => {
    try {
      sessionStorage.clear();
      setCacheCleared(true);
      setTimeout(() => setCacheCleared(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  const isAdmin = user?.role === 'ADMIN';
  const isFaculty = user?.role === 'FACULTY';
  const profileUrl = isAdmin || isFaculty ? '/admin/profile' : '/profile';

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Settings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage your appearance, session preferences, and account settings.
          </p>
        </div>

        {saveStatus && (
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shadow-sm self-start sm:self-center">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 animate-pulse" />
            <span>
              {saveStatus === 'saving'
                ? 'Saving...'
                : saveStatus === 'saved_laptop'
                ? 'Student login restriction saved'
                : 'Theme preference saved'}
            </span>
          </div>
        )}
      </div>

      {/* Appearance */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Appearance
          </h2>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Interface Theme
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose between Light and Dark mode. Automatically synced to your account.
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 self-start sm:self-center shrink-0">
              <button
                type="button"
                onClick={() => handleSelectTheme('light')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <Sun className={`w-3.5 h-3.5 ${theme === 'light' ? 'text-amber-500' : ''}`} />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectTheme('dark')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <Moon className={`w-3.5 h-3.5 ${theme === 'dark' ? 'text-[#4f6bf7]' : ''}`} />
                <span>Dark</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Assessment Security (Admin & Faculty) */}
      {(isAdmin || isFaculty) && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Assessment Security
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
              <div className="space-y-1 max-w-xl">
                <div className="flex items-center gap-2 flex-wrap">
                  <Laptop className="w-4 h-4 text-[#4f6bf7] shrink-0" />
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Restrict Student Login to Laptop Screen Only
                  </p>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                      laptopOnly
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {laptopOnly ? 'Enforced' : 'Disabled'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Students created by or assigned to you can only log in on screens at least 1024px wide. Mobile and tablet logins are blocked when enabled.
                </p>
              </div>

              <div className="flex items-center shrink-0 self-start sm:self-center">
                <label className={`relative inline-flex items-center cursor-pointer ${togglingLaptop ? 'opacity-50 cursor-wait' : ''}`}>
                  <input
                    type="checkbox"
                    checked={Boolean(laptopOnly)}
                    disabled={togglingLaptop}
                    onChange={handleToggleLaptopOnly}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 dark:after:border-slate-600 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#4f6bf7]" />
                </label>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Faculty MCP Access Control - Admin Only */}
      {isAdmin && <AdminFacultyMcpCard />}

      {/* Bulk Deletion - Admin Only */}
      {isAdmin && <AdminDangerZoneCard />}

      {/* Session & Account */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Session & Account
          </h2>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Temporary Session Cache
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Clear temporary local drafts and session storage without logging out.
              </p>
            </div>

            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-center shrink-0"
            >
              {cacheCleared ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Cleared</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Clear Cache</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Profile & Password
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Update your personal information, profile picture, and account password.
              </p>
            </div>

            <Link
              to={profileUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-center shrink-0"
            >
              <span>Manage Profile</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

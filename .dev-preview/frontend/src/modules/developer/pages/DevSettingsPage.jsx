import React, { useState, useEffect } from 'react';
import devApi from '../api/devApi';
import { useTheme } from '../../../context/ThemeContext';
import { Sun, Moon, CheckCircle2 } from 'lucide-react';

export default function DevSettingsPage() {
  const { theme, setTheme } = useTheme();
  const [prefs, setPrefs] = useState({
    defaultRefreshIntervalMs: 15000,
    logBufferLimit: 200,
    autoStreamLogs: true,
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    devApi.get('/settings').then((res) => {
      if (res.data?.data) setPrefs(res.data.data);
    }).catch(() => {});
  }, []);

  const savePrefs = async (next) => {
    setPrefs(next);
    try {
      await devApi.put('/settings', next);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Developer Preferences
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Configure Control Center theme, telemetry intervals, and log streaming limits
          </p>
        </div>
        {saved && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5" /> Saved
          </span>
        )}
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
          <div>
            <p className="text-sm font-semibold">Interface Theme</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Switch between Light and Dark mode.</p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start sm:self-center">
            <button
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                theme === 'light' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-amber-500" /> Light
            </button>
            <button
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                theme === 'dark' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <Moon className="w-3.5 h-3.5 text-[#4f6bf7]" /> Dark
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
          <div>
            <p className="text-sm font-semibold">Default Telemetry Refresh Interval</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Polling cadence for server overview metrics.</p>
          </div>
          <select
            value={prefs.defaultRefreshIntervalMs}
            onChange={(e) => savePrefs({ ...prefs, defaultRefreshIntervalMs: Number(e.target.value) })}
            className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <option value={5000}>5 seconds</option>
            <option value={15000}>15 seconds</option>
            <option value={30000}>30 seconds</option>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
          <div>
            <p className="text-sm font-semibold">Live Log Buffer Size</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Maximum log lines retained per stream session.</p>
          </div>
          <select
            value={prefs.logBufferLimit}
            onChange={(e) => savePrefs({ ...prefs, logBufferLimit: Number(e.target.value) })}
            className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <option value={100}>100 lines</option>
            <option value={200}>200 lines</option>
            <option value={500}>500 lines</option>
          </select>
        </div>
      </section>
    </div>
  );
}

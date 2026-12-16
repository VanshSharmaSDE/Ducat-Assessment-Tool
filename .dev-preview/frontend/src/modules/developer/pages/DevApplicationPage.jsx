import React, { useState, useEffect, useCallback } from 'react';
import devApi from '../api/devApi';
import { StatCard, StatusBadge, ConfirmModal } from '../components/DevUI';
import { AppWindow, ShieldAlert, Activity, RotateCw, CheckCircle2, X } from 'lucide-react';

export default function DevApplicationPage() {
  const [app, setApp] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [maintMsg, setMaintMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await devApi.get('/application');
      const d = res.data?.data;
      setApp(d);
      setMaintMsg(d?.maintenance?.message || '');
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const runChecks = async () => {
    setBusy(true);
    try {
      const res = await devApi.post('/application/health-check');
      setHealth(res.data?.data);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Health check failed' });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    setBusy(true);
    try {
      if (confirmAction === 'maintenance') {
        const next = !app?.maintenance?.enabled;
        await devApi.post('/application/maintenance', { enabled: next, message: maintMsg });
        setToast({ type: 'success', text: `Maintenance mode ${next ? 'enabled' : 'disabled'}.` });
        await load();
      } else if (confirmAction === 'restart') {
        const res = await devApi.post('/application/restart');
        setToast({
          type: res.data?.data?.restarted ? 'success' : 'error',
          text: res.data?.data?.message || 'Application restart triggered.',
        });
      }
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Operation failed' });
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  if (loading) {
    return <div className="p-8 text-xs text-slate-400">Loading application status...</div>;
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Application Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Service health checks, maintenance mode, and controlled runtime operations
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={runChecks}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4f6bf7] hover:bg-blue-600 text-white text-xs font-bold cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5" /> Run Health Checks
          </button>
          <button
            onClick={() => setConfirmAction('restart')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" /> Restart App
          </button>
        </div>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
          toast.type === 'error'
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700'
            : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700'
        }`}>
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Backend API" value="Online" subtitle={`v${app?.version} (${app?.environment})`} icon={AppWindow} accent="emerald" />
        <StatCard title="Database" value={app?.mongoStatus || 'unknown'} subtitle="MongoDB Atlas / Local" icon={CheckCircle2} accent="blue" />
        <StatCard title="Frontend Bundle" value={app?.frontendDeploymentStatus} subtitle={`v${app?.frontendVersion}`} icon={AppWindow} accent="indigo" />
        <StatCard
          title="Maintenance Mode"
          value={app?.maintenance?.enabled ? 'ACTIVE' : 'OFF'}
          subtitle="DB & uploads preserved"
          icon={ShieldAlert}
          accent={app?.maintenance?.enabled ? 'rose' : 'emerald'}
        />
      </div>

      {/* Maintenance Mode Control */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Maintenance Mode</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Returns HTTP 503 for candidate/admin endpoints while keeping the Developer Control Center accessible.
            </p>
          </div>
          <button
            onClick={() => setConfirmAction('maintenance')}
            className={`px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer shrink-0 ${
              app?.maintenance?.enabled ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
            }`}
          >
            {app?.maintenance?.enabled ? 'Disable Maintenance Mode' : 'Enable Maintenance Mode'}
          </button>
        </div>

        <input
          type="text"
          value={maintMsg}
          onChange={(e) => setMaintMsg(e.target.value)}
          placeholder="Custom maintenance message..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
        />
      </div>

      {/* Health Checks Result */}
      {health && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Diagnostic Health Check Results</h2>
            <StatusBadge status={health.overallStatus} />
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {health.checks.map((c, i) => (
              <div key={i} className="py-2.5 flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">{c.name}</p>
                  <p className="text-[11px] text-slate-400">{c.detail}</p>
                </div>
                <div className="flex items-center gap-2">
                  {c.latencyMs !== undefined && <span className="font-mono text-[11px] text-slate-400">{c.latencyMs}ms</span>}
                  <StatusBadge status={c.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Configuration Status */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-3">
        <h2 className="text-sm font-bold">Runtime Configuration Status (Non-Sensitive Flags)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {Object.entries(app?.configurationStatus || {}).map(([k, v]) => (
            <div key={k} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-[11px] text-slate-400 truncate">{k}</p>
              <p className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">{String(v)}</p>
            </div>
          ))}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={confirmAction === 'restart' ? 'Restart Application' : 'Toggle Maintenance Mode'}
        message={
          confirmAction === 'restart'
            ? 'Trigger controlled PM2 application restart? Active requests may briefly reconnect.'
            : `Are you sure you want to ${app?.maintenance?.enabled ? 'disable' : 'enable'} maintenance mode?`
        }
        confirmLabel="Proceed"
        danger={confirmAction === 'restart' || !app?.maintenance?.enabled}
        loading={busy}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import devApi from '../api/devApi';
import { StatusBadge, ConfirmModal, formatBytes, formatUptime } from '../components/DevUI';
import { Cpu, Play, Square, RotateCw, ScrollText, X } from 'lucide-react';

export default function DevProcessesPage() {
  const [data, setData] = useState({ pm2Available: false, processes: [], message: '' });
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [logModal, setLogModal] = useState(null);

  const loadProcesses = useCallback(async () => {
    try {
      const res = await devApi.get('/processes');
      setData(res.data?.data || { pm2Available: false, processes: [] });
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Failed to list processes' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProcesses();
  }, [loadProcesses]);

  const executeAction = async () => {
    if (!confirm) return;
    setActionLoading(true);
    try {
      await devApi.post('/processes/action', { name: confirm.name, action: confirm.action });
      setToast({ type: 'success', text: `Process "${confirm.name}" ${confirm.action} completed.` });
      await loadProcesses();
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Process action failed' });
    } finally {
      setActionLoading(false);
      setConfirm(null);
    }
  };

  const openLogs = async (name) => {
    try {
      const res = await devApi.get(`/processes/${encodeURIComponent(name)}/logs?lines=100`);
      setLogModal({ name, lines: res.data?.data?.lines || [] });
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Unable to load process logs' });
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Process Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage registered PM2 application processes with allowlisted controls
          </p>
        </div>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
          toast.type === 'error'
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
        }`}>
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {data.message && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs">
          {data.message}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4 font-semibold">Process Name</th>
                <th className="py-3.5 px-4 font-semibold">PID</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold">CPU</th>
                <th className="py-3.5 px-4 font-semibold">Memory</th>
                <th className="py-3.5 px-4 font-semibold">Uptime</th>
                <th className="py-3.5 px-4 font-semibold">Restarts</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan={8} className="py-8 text-center text-slate-400">Loading processes...</td></tr>
              ) : data.processes.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-slate-400">No processes found.</td></tr>
              ) : (
                data.processes.map((proc) => (
                  <tr key={proc.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-[#4f6bf7]" />
                      <span>{proc.name}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono">{proc.pid || '—'}</td>
                    <td className="py-3.5 px-4"><StatusBadge status={proc.status} /></td>
                    <td className="py-3.5 px-4 font-mono">{proc.cpu}%</td>
                    <td className="py-3.5 px-4 font-mono">{formatBytes(proc.memoryBytes)}</td>
                    <td className="py-3.5 px-4 text-slate-500">{formatUptime(proc.uptimeMs / 1000)}</td>
                    <td className="py-3.5 px-4 font-mono">{proc.restarts}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {proc.manageable && (
                          <>
                            <button
                              onClick={() => setConfirm({ name: proc.name, action: 'start' })}
                              className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 hover:bg-emerald-100 cursor-pointer"
                              title="Start"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setConfirm({ name: proc.name, action: 'restart' })}
                              className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#4f6bf7] hover:bg-blue-100 cursor-pointer"
                              title="Restart"
                            >
                              <RotateCw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setConfirm({ name: proc.name, action: 'stop' })}
                              className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                              title="Stop"
                            >
                              <Square className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {data.pm2Available && (
                          <button
                            onClick={() => openLogs(proc.name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 text-[11px] font-semibold cursor-pointer"
                          >
                            <ScrollText className="w-3.5 h-3.5" /> Logs
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirm)}
        title={`Confirm Process ${confirm?.action?.toUpperCase()}`}
        message={`Are you sure you want to ${confirm?.action} the PM2 process "${confirm?.name}"? This action is logged to the developer audit trail.`}
        confirmLabel={`Yes, ${confirm?.action}`}
        danger={confirm?.action === 'stop'}
        loading={actionLoading}
        onConfirm={executeAction}
        onCancel={() => setConfirm(null)}
      />

      {logModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-3xl bg-slate-950 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 text-slate-200">
              <span className="text-xs font-bold font-mono">PM2 Logs: {logModal.name}</span>
              <button onClick={() => setLogModal(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-[65vh] overflow-y-auto font-mono text-[11px] text-slate-300 space-y-1">
              {logModal.lines.length === 0 ? (
                <p className="text-slate-500">No recent log lines.</p>
              ) : (
                logModal.lines.map((line, i) => <div key={i} className="whitespace-pre-wrap break-all">{line}</div>)
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

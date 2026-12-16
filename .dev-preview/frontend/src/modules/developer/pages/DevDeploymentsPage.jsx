import React, { useState, useEffect, useCallback } from 'react';
import devApi from '../api/devApi';
import { StatCard, StatusBadge, ConfirmModal } from '../components/DevUI';
import { Rocket, GitBranch, Archive, RotateCcw, Hammer, X } from 'lucide-react';

export default function DevDeploymentsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [buildResult, setBuildResult] = useState(null);
  const [rollbackId, setRollbackId] = useState(null);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await devApi.get('/deployments');
      setData(res.data?.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const createBackup = async () => {
    setBusy(true);
    try {
      const res = await devApi.post('/deployments/backup', { label: 'manual-release-snapshot' });
      setToast({ type: 'success', text: `Release snapshot created: ${res.data?.data?.id}` });
      await load();
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Backup failed' });
    } finally {
      setBusy(false);
    }
  };

  const validateBuild = async () => {
    setBusy(true);
    try {
      const res = await devApi.post('/deployments/validate-build');
      setBuildResult(res.data?.data);
      await load();
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Build validation failed' });
    } finally {
      setBusy(false);
    }
  };

  const confirmRollback = async () => {
    if (!rollbackId) return;
    setBusy(true);
    try {
      await devApi.post('/deployments/rollback', { backupId: rollbackId });
      setToast({ type: 'success', text: `Rolled back frontend bundle to ${rollbackId}` });
      await load();
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Rollback failed' });
    } finally {
      setBusy(false);
      setRollbackId(null);
    }
  };

  if (loading) {
    return <div className="p-8 text-xs text-slate-400">Loading deployment telemetry...</div>;
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Deployment &amp; Releases
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Git revision status, release snapshots, build validation, and atomic bundle rollback
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={createBackup}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5 text-amber-500" /> Create Snapshot
          </button>
          <button
            onClick={validateBuild}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4f6bf7] hover:bg-blue-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Hammer className="w-3.5 h-3.5" /> {busy ? 'Building...' : 'Validate Production Build'}
          </button>
        </div>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
          toast.type === 'error'
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 text-rose-700'
            : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-700'
        }`}>
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="App Version" value={`v${data?.version}`} subtitle={`Frontend v${data?.frontendVersion}`} icon={Rocket} accent="blue" />
        <StatCard title="Git Branch" value={data?.gitBranch || 'N/A'} subtitle={`Commit ${data?.gitCommit}`} icon={GitBranch} accent="indigo" />
        <StatCard title="Frontend Bundle" value={data?.frontendBuild?.built ? 'Built' : 'Missing'} subtitle={data?.frontendBuild?.lastBuiltAt ? new Date(data.frontendBuild.lastBuiltAt).toLocaleString() : 'Not built'} icon={Hammer} accent={data?.frontendBuild?.built ? 'emerald' : 'amber'} />
        <StatCard title="Release Snapshots" value={(data?.releaseBackups || []).length} subtitle="Available for rollback" icon={Archive} accent="emerald" />
      </div>

      {buildResult && (
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-200">Build Validation Output</span>
            <StatusBadge status={buildResult.success ? 'PASS' : 'FAIL'} />
          </div>
          <pre className="text-[11px] font-mono text-slate-300 max-h-48 overflow-y-auto whitespace-pre-wrap">
            {buildResult.stdout || buildResult.stderr}
          </pre>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Release Backups */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold">Release Snapshots &amp; Rollback</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {(data?.releaseBackups || []).length === 0 ? (
              <p className="py-4 text-slate-400">No release snapshots yet. Click "Create Snapshot" before deploying.</p>
            ) : (
              data.releaseBackups.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono font-bold text-slate-800 dark:text-slate-100">{b.id}</p>
                    <p className="text-[11px] text-slate-400">
                      Commit {b.commit} • {new Date(b.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    onClick={() => setRollbackId(b.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold hover:bg-amber-100 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Rollback
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Git Commits */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold">Recent Git History</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {(data?.recentCommits || []).map((c) => (
              <div key={c.hash} className="py-2.5 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{c.message}</span>
                  <span className="font-mono text-[11px] text-[#4f6bf7] shrink-0">{c.hash}</span>
                </div>
                <p className="text-[11px] text-slate-400">{c.author} • {c.date}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(rollbackId)}
        title="Confirm Release Rollback"
        message={`Roll back the production frontend bundle to snapshot "${rollbackId}"? A pre-rollback backup of the current bundle will be saved automatically.`}
        confirmLabel="Rollback Now"
        danger
        loading={busy}
        onConfirm={confirmRollback}
        onCancel={() => setRollbackId(null)}
      />
    </div>
  );
}

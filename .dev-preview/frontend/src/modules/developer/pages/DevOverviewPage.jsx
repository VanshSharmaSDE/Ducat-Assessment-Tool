import React, { useState, useEffect, useCallback } from 'react';
import devApi from '../api/devApi';
import { StatCard, StatusBadge, SkeletonGrid, formatBytes, formatUptime } from '../components/DevUI';
import {
  Cpu,
  MemoryStick,
  HardDrive,
  Clock,
  Server,
  Box,
  Layers,
  Globe,
  Activity,
} from 'lucide-react';

export default function DevOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [intervalMs, setIntervalMs] = useState(15000);

  const load = useCallback(async () => {
    try {
      const res = await devApi.get('/overview');
      setData(res.data?.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load server overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!intervalMs) return;
    const t = setInterval(load, intervalMs);
    return () => clearInterval(t);
  }, [intervalMs, load]);

  if (loading) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
        <SkeletonGrid count={4} />
        <SkeletonGrid count={4} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
          {error}
        </div>
      </div>
    );
  }

  const { system, application, docker } = data || {};

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header + Auto-Refresh Interval Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Infrastructure Overview
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Live host telemetry, runtime services, and container status for {system?.hostname}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Auto-refresh:</span>
          <select
            value={intervalMs}
            onChange={(e) => setIntervalMs(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#4f6bf7]"
          >
            <option value={5000}>Every 5s</option>
            <option value={15000}>Every 15s</option>
            <option value={30000}>Every 30s</option>
            <option value={0}>Paused</option>
          </select>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="CPU Usage"
          value={`${system?.cpu?.usagePercent ?? 0}%`}
          subtitle={`${system?.cpu?.cores || 0} cores • Load ${system?.loadAverage?.join(', ')}`}
          icon={Cpu}
          accent="blue"
        />
        <StatCard
          title="RAM Usage"
          value={`${system?.memory?.usagePercent ?? 0}%`}
          subtitle={`${formatBytes(system?.memory?.usedBytes)} / ${formatBytes(system?.memory?.totalBytes)}`}
          icon={MemoryStick}
          accent="indigo"
        />
        <StatCard
          title="Disk Usage"
          value={`${system?.disk?.usagePercent ?? 0}%`}
          subtitle={`${formatBytes(system?.disk?.freeBytes)} free of ${formatBytes(system?.disk?.totalBytes)}`}
          icon={HardDrive}
          accent={system?.disk?.usagePercent > 85 ? 'rose' : 'emerald'}
        />
        <StatCard
          title="Server Uptime"
          value={formatUptime(system?.uptimeSeconds)}
          subtitle={`Backend up ${formatUptime(application?.backendUptimeSeconds)}`}
          icon={Clock}
          accent="emerald"
        />
      </div>

      {/* Server & Application Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Server Information */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Server className="w-4 h-4 text-[#4f6bf7]" /> Server Information
            </h2>
            <span className="text-[11px] font-mono text-slate-400">{system?.timezone}</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {[
              ['Hostname', system?.hostname],
              ['OS / Distro', system?.osDistro],
              ['Architecture', `${system?.platform} (${system?.arch})`],
              ['CPU Model', system?.cpu?.model],
              ['Swap Usage', system?.swap?.available ? `${formatBytes(system.swap.usedBytes)} / ${formatBytes(system.swap.totalBytes)}` : 'Not configured / N/A'],
              ['System Time', system?.systemTime ? new Date(system.systemTime).toLocaleString() : '—'],
              ['Network IPs', (system?.network?.interfaces || []).map((i) => `${i.interface}: ${i.address}`).join(' • ') || 'Localhost only'],
              ['Network I/O', system?.network?.available ? `RX ${formatBytes(system.network.rxBytes)} / TX ${formatBytes(system.network.txBytes)}` : 'Host counters unavailable'],
            ].map(([k, v]) => (
              <div key={k} className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">{k}</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 text-right truncate">{v || '—'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Application Information */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#4f6bf7]" /> Application Stack
            </h2>
            <StatusBadge status={application?.environment} />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Application</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {application?.name} (v{application?.version})
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Deployment Path</span>
              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 truncate">{application?.deploymentPath}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Node.js / npm</span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {application?.nodeVersion} / npm {application?.npmVersion}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">MongoDB Connection</span>
              <StatusBadge status={application?.mongoStatus} />
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">PM2 Process Manager</span>
              <StatusBadge status={application?.pm2Status} label={`${application?.pm2Status} (${application?.pm2ProcessCount})`} />
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Frontend Bundle</span>
              <StatusBadge status={application?.frontendDeploymentStatus} />
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Nginx Reverse Proxy</span>
              <StatusBadge status={application?.nginxStatus} />
            </div>
            {application?.sslExpiry && (
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-slate-500 dark:text-slate-400">SSL Certificate Expiry</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {application.sslExpiry.daysRemaining} days remaining
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Docker Containers (Only displayed when Docker is installed & available) */}
      {docker?.installed && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Box className="w-4 h-4 text-[#4f6bf7]" /> Docker Containers (v{docker.serverVersion})
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <StatusBadge status="running" label={`${docker.runningCount} Running`} />
              <StatusBadge status="stopped" label={`${docker.stoppedCount} Stopped`} />
            </div>
          </div>

          {docker.containers.length === 0 ? (
            <p className="text-xs text-slate-400">No containers found on this host.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-3 font-semibold">Container</th>
                    <th className="py-2.5 px-3 font-semibold">Image</th>
                    <th className="py-2.5 px-3 font-semibold">State</th>
                    <th className="py-2.5 px-3 font-semibold">CPU</th>
                    <th className="py-2.5 px-3 font-semibold">Memory</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {docker.containers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100">{c.name}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{c.image}</td>
                      <td className="py-2.5 px-3"><StatusBadge status={c.state} /></td>
                      <td className="py-2.5 px-3 font-mono">{c.cpu}</td>
                      <td className="py-2.5 px-3 font-mono">{c.memUsage}</td>
                      <td className="py-2.5 px-3 text-slate-500">{c.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import devApi from '../api/devApi';
import { StatCard, SkeletonGrid, formatBytes, formatUptime } from '../components/DevUI';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Cpu, MemoryStick, HardDrive, Activity, Network, Server } from 'lucide-react';

export default function DevServerPage() {
  const [metrics, setMetrics] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMetrics = useCallback(async () => {
    try {
      const res = await devApi.get('/server');
      const d = res.data?.data;
      setMetrics(d);
      setError('');

      const point = {
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        cpu: d?.system?.cpu?.usagePercent ?? 0,
        ram: d?.system?.memory?.usagePercent ?? 0,
      };
      setHistory((prev) => [...prev.slice(-29), point]);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch server telemetry');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMetrics();
    const timer = setInterval(fetchMetrics, 5000);
    return () => clearInterval(timer);
  }, [fetchMetrics]);

  if (loading) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
        <SkeletonGrid count={4} />
      </div>
    );
  }

  const sys = metrics?.system;
  const processes = metrics?.processes || [];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
          Live Server Monitor
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          Real-time CPU, memory, disk, load average, and active host processes (5s sampling)
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="CPU Load" value={`${sys?.cpu?.usagePercent ?? 0}%`} subtitle={`${sys?.cpu?.cores} logical cores`} icon={Cpu} accent="blue" />
        <StatCard title="Memory Used" value={formatBytes(sys?.memory?.usedBytes)} subtitle={`of ${formatBytes(sys?.memory?.totalBytes)} (${sys?.memory?.usagePercent}%)`} icon={MemoryStick} accent="indigo" />
        <StatCard title="Disk Free" value={formatBytes(sys?.disk?.freeBytes)} subtitle={`${sys?.disk?.usagePercent}% utilized`} icon={HardDrive} accent="emerald" />
        <StatCard title="Load Avg (1/5/15m)" value={sys?.loadAverage?.join(' / ') || '0 / 0 / 0'} subtitle={`Uptime: ${formatUptime(sys?.uptimeSeconds)}`} icon={Activity} accent="amber" />
      </div>

      {/* Live CPU & RAM Chart */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#4f6bf7]" /> CPU &amp; Memory Telemetry (%)
          </h2>
          <span className="text-[11px] text-slate-400">Rolling 2.5 minute window</span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} unit="%" />
              <Tooltip />
              <Area type="monotone" dataKey="cpu" name="CPU %" stroke="#4f6bf7" fill="#4f6bf7" fillOpacity={0.18} strokeWidth={2} />
              <Area type="monotone" dataKey="ram" name="RAM %" stroke="#10b981" fill="#10b981" fillOpacity={0.15} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Network & Process Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Network className="w-4 h-4 text-[#4f6bf7]" /> Network Interfaces
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {(sys?.network?.interfaces || []).length === 0 ? (
              <p className="py-3 text-slate-400">No external IPv4 interfaces detected.</p>
            ) : (
              sys.network.interfaces.map((iface, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{iface.interface}</span>
                  <span className="font-mono text-slate-500">{iface.address}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Server className="w-4 h-4 text-[#4f6bf7]" /> Top Resource Processes
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 px-3">PID</th>
                  <th className="py-2 px-3">Command</th>
                  <th className="py-2 px-3">CPU %</th>
                  <th className="py-2 px-3">Mem %</th>
                  <th className="py-2 px-3">RSS</th>
                  <th className="py-2 px-3">Elapsed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {processes.map((p) => (
                  <tr key={p.pid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-3 font-mono">{p.pid}</td>
                    <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200">{p.command}</td>
                    <td className="py-2 px-3 font-mono">{p.cpuPercent}%</td>
                    <td className="py-2 px-3 font-mono">{p.memPercent}%</td>
                    <td className="py-2 px-3 font-mono">{formatBytes(p.rssKb * 1024)}</td>
                    <td className="py-2 px-3 text-slate-400">{p.elapsed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

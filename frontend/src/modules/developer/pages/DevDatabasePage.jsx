import React, { useState, useEffect } from 'react';
import devApi from '../api/devApi';
import { StatCard, StatusBadge, SkeletonGrid, formatBytes } from '../components/DevUI';
import { Database, Layers, HardDrive, Activity, KeyRound, X } from 'lucide-react';

export default function DevDatabasePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedCol, setSelectedCol] = useState(null);

  useEffect(() => {
    devApi
      .get('/database')
      .then((res) => setData(res.data?.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <SkeletonGrid count={4} />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Database Monitoring
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Read-only MongoDB inspection for <span className="font-mono font-semibold">{data?.databaseName}</span>
          </p>
        </div>
        <StatusBadge status={data?.status || 'unknown'} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Collections" value={data?.stats?.collectionsCount ?? 0} subtitle="Active namespaces" icon={Layers} accent="blue" />
        <StatCard title="Total Documents" value={(data?.stats?.objects ?? 0).toLocaleString()} subtitle={`Avg obj ${formatBytes(data?.stats?.avgObjSizeBytes)}`} icon={Database} accent="indigo" />
        <StatCard title="Storage Size" value={formatBytes(data?.stats?.storageSizeBytes)} subtitle={`Data ${formatBytes(data?.stats?.dataSizeBytes)} • Indexes ${formatBytes(data?.stats?.indexSizeBytes)}`} icon={HardDrive} accent="emerald" />
        <StatCard title="Connections" value={data?.connections?.current ?? 'N/A'} subtitle={data?.connections ? `${data.connections.available} available` : 'Server status restricted'} icon={Activity} accent="amber" />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Collections &amp; Indexes</h2>
          <span className="text-[11px] text-slate-400">Read-only mode enforced</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-500">
                <th className="py-3 px-4 font-semibold">Collection</th>
                <th className="py-3 px-4 font-semibold">Documents</th>
                <th className="py-3 px-4 font-semibold">Indexes</th>
                <th className="py-3 px-4 font-semibold text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.collections || []).map((col) => (
                <tr key={col.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-mono font-bold text-slate-800 dark:text-slate-100">{col.name}</td>
                  <td className="py-3 px-4 font-mono">{col.documentCount.toLocaleString()}</td>
                  <td className="py-3 px-4 font-mono">{col.indexCount}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => setSelectedCol(col)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-[11px] font-semibold cursor-pointer"
                    >
                      <KeyRound className="w-3 h-3" /> View Indexes
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedCol && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold font-mono text-slate-800 dark:text-slate-100">
                Indexes: {selectedCol.name}
              </h3>
              <button onClick={() => setSelectedCol(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 max-h-[60vh] overflow-y-auto">
              {selectedCol.indexes.map((idx) => (
                <div key={idx.name} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-800 dark:text-slate-100">{idx.name}</span>
                    {idx.unique && <StatusBadge status="info" label="UNIQUE" />}
                  </div>
                  <pre className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{JSON.stringify(idx.key)}</pre>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

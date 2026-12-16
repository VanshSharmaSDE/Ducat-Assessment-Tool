import React, { useState, useEffect, useCallback } from 'react';
import devApi from '../api/devApi';
import { StatusBadge } from '../components/DevUI';
import { History, Search, ChevronLeft, ChevronRight } from 'lucide-react';

export default function DevAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [operationType, setOperationType] = useState('ALL');
  const [result, setResult] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await devApi.get(
        `/audit-logs?page=${page}&limit=25&operationType=${encodeURIComponent(operationType)}&result=${encodeURIComponent(result)}&search=${encodeURIComponent(search)}`
      );
      setLogs(res.data?.data?.logs || []);
      setPagination(res.data?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [operationType, result, search]);

  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Security &amp; Audit Logs
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Append-only immutable audit trail of all developer operations ({pagination.total} records)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={operationType}
          onChange={(e) => setOperationType(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
        >
          <option value="ALL">All Operations</option>
          <option value="DEV_LOGIN_SUCCESS">Login Success</option>
          <option value="DEV_LOGIN_FAILED">Login Failed</option>
          <option value="FILE_WRITE">File Write</option>
          <option value="FILE_DELETE">File Delete</option>
          <option value="PROCESS_RESTART">Process Restart</option>
          <option value="MAINTENANCE_TOGGLE">Maintenance Toggle</option>
          <option value="DEPLOYMENT_DEPLOY">Deployment</option>
          <option value="DEPLOYMENT_ROLLBACK">Rollback</option>
        </select>

        <select
          value={result}
          onChange={(e) => setResult(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
        >
          <option value="ALL">All Results</option>
          <option value="SUCCESS">Success</option>
          <option value="FAILURE">Failure</option>
          <option value="DENIED">Denied</option>
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search resource or identity..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-500">
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">Developer</th>
                <th className="py-3 px-4 font-semibold">Operation</th>
                <th className="py-3 px-4 font-semibold">Target Resource</th>
                <th className="py-3 px-4 font-semibold">Result</th>
                <th className="py-3 px-4 font-semibold">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-400">Loading audit logs...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-400">No audit records match your filters.</td></tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 font-semibold">{log.developerId}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] font-bold text-[#4f6bf7]">{log.operationType}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {log.targetResource || '—'}
                    </td>
                    <td className="py-2.5 px-4"><StatusBadge status={log.result} /></td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400">{log.ipAddress}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>Page {pagination.page} of {pagination.totalPages}</span>
          <div className="flex items-center gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => load(pagination.page - 1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => load(pagination.page + 1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

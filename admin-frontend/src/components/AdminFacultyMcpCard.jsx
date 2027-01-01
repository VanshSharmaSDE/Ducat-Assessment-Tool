import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../api/axios';
import {
  Search,
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

export default function AdminFacultyMcpCard() {
  const [facultyList, setFacultyList] = useState([]);
  const [filters, setFilters] = useState({ organizations: [], technologies: [], batches: [] });
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [search, setSearch] = useState('');
  const [orgFilter, setOrgFilter] = useState('ALL');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [techFilter, setTechFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | ENABLED | DISABLED

  const fetchFacultyMcp = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await api.get('/admin/faculty-mcp');
      setFacultyList(res.data?.data?.faculty || []);
      setFilters(
        res.data?.data?.filters || { organizations: [], technologies: [], batches: [] }
      );
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to load faculty MCP list.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFacultyMcp();
  }, [fetchFacultyMcp]);

  const handleToggle = async (member) => {
    const nextValue = !member.mcpEnabled;
    setTogglingId(member._id);
    setFeedback(null);
    try {
      await api.patch(`/admin/faculty-mcp/${member._id}`, { mcpEnabled: nextValue });
      setFacultyList((prev) =>
        prev.map((f) => (f._id === member._id ? { ...f, mcpEnabled: nextValue } : f))
      );
      setFeedback({
        type: 'success',
        message: `MCP ${nextValue ? 'enabled' : 'disabled'} for ${member.name}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update MCP access.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const filteredFaculty = useMemo(() => {
    return facultyList.filter((f) => {
      if (orgFilter !== 'ALL' && f.organization !== orgFilter) return false;
      if (batchFilter !== 'ALL' && !f.batches?.includes(batchFilter)) return false;
      if (
        techFilter !== 'ALL' &&
        f.technology !== techFilter &&
        !f.technologies?.includes(techFilter)
      ) {
        return false;
      }
      if (statusFilter === 'ENABLED' && !f.mcpEnabled) return false;
      if (statusFilter === 'DISABLED' && f.mcpEnabled) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          f.name?.toLowerCase().includes(q) ||
          f.email?.toLowerCase().includes(q) ||
          f.facultyId?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [facultyList, search, orgFilter, batchFilter, techFilter, statusFilter]);

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
      <div className="px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#4f6bf7]" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Faculty MCP Access Control
          </h2>
        </div>
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#4f6bf7] border border-blue-200 dark:border-blue-800">
          {facultyList.filter((f) => f.mcpEnabled).length} / {facultyList.length} Enabled
        </span>
      </div>

      <div className="p-6 space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
          Enable or disable AI Assistant (MCP) access for individual faculty accounts. Faculty members can only connect ChatGPT or Claude when enabled here.
        </p>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search faculty..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4f6bf7]"
            />
          </div>

          <select
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#4f6bf7]"
          >
            <option value="ALL">All Organizations</option>
            {filters.organizations.map((org) => (
              <option key={org} value={org}>{org}</option>
            ))}
          </select>

          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#4f6bf7]"
          >
            <option value="ALL">All Batches</option>
            {filters.batches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <select
            value={techFilter}
            onChange={(e) => setTechFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#4f6bf7]"
          >
            <option value="ALL">All Technologies</option>
            {filters.technologies.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#4f6bf7]"
          >
            <option value="ALL">All MCP Status</option>
            <option value="ENABLED">MCP Enabled</option>
            <option value="DISABLED">MCP Disabled</option>
          </select>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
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

        {/* Faculty Table */}
        {loading ? (
          <div className="py-6 text-xs text-slate-400 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading faculty accounts...</span>
          </div>
        ) : filteredFaculty.length === 0 ? (
          <p className="py-6 text-xs text-slate-400 text-center">
            No faculty accounts match the selected filters.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-bold">Faculty</th>
                  <th className="py-2.5 px-4 font-bold">Organization</th>
                  <th className="py-2.5 px-4 font-bold">Technology</th>
                  <th className="py-2.5 px-4 font-bold">Batches</th>
                  <th className="py-2.5 px-4 font-bold text-right">MCP Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredFaculty.map((f) => (
                  <tr key={f._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-800 dark:text-slate-100">{f.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {f.email || f.facultyId || '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {f.organization || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {f.technology || (f.technologies?.length ? f.technologies.join(', ') : '—')}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {f.batches?.length ? f.batches.join(', ') : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2.5">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {f.mcpEnabled ? 'Enabled' : 'Disabled'}
                        </span>
                        <label
                          className={`relative inline-flex items-center cursor-pointer ${
                            togglingId === f._id ? 'opacity-50 cursor-wait' : ''
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(f.mcpEnabled)}
                            disabled={togglingId === f._id}
                            onChange={() => handleToggle(f)}
                            className="sr-only peer"
                          />
                          <div className="w-10 h-5 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#4f6bf7]" />
                        </label>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

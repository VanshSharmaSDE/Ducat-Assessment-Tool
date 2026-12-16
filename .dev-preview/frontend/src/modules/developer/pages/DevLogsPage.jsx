import React, { useState, useEffect, useRef } from 'react';
import devApi, { getDevStreamUrl } from '../api/devApi';
import { ScrollText, Pause, Play, Trash2, Download, Search } from 'lucide-react';

export default function DevLogsPage() {
  const [sources, setSources] = useState([]);
  const [sourceId, setSourceId] = useState('app-combined');
  const [level, setLevel] = useState('all');
  const [search, setSearch] = useState('');
  const [paused, setPaused] = useState(false);
  const [entries, setEntries] = useState([]);
  const [available, setAvailable] = useState(true);
  const bottomRef = useRef(null);

  useEffect(() => {
    devApi.get('/logs/sources').then((res) => {
      const list = res.data?.data || [];
      setSources(list);
      const firstAvail = list.find((s) => s.available);
      if (firstAvail) setSourceId(firstAvail.id);
    });
  }, []);

  useEffect(() => {
    if (paused) return;
    const url = getDevStreamUrl(
      `/logs/stream?sourceId=${encodeURIComponent(sourceId)}&level=${encodeURIComponent(level)}&search=${encodeURIComponent(search)}`
    );
    const es = new EventSource(url, { withCredentials: true });
    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        setAvailable(payload.available);
        setEntries(payload.entries || []);
      } catch {
        // ignore
      }
    };
    return () => es.close();
  }, [sourceId, level, search, paused]);

  const handleDownload = () => {
    const text = entries.map((e) => `[${e.level.toUpperCase()}] ${e.message}`).join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sourceId}-${new Date().toISOString().slice(0, 10)}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const levelColor = (lvl) => {
    if (lvl === 'error') return 'text-rose-400';
    if (lvl === 'warn') return 'text-amber-400';
    if (lvl === 'debug') return 'text-indigo-400';
    return 'text-emerald-400';
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Live Server Logs
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time SSE log streaming with credential redaction (clearing viewer does not delete server logs)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setPaused(!paused)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5 text-emerald-500" /> : <Pause className="w-3.5 h-3.5 text-amber-500" />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            onClick={() => setEntries([])}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-slate-400" /> Clear Viewer
          </button>
          <button
            onClick={handleDownload}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#4f6bf7] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Download
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={sourceId}
          onChange={(e) => setSourceId(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
        >
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label} {s.available ? '' : '(Not present on host)'}
            </option>
          ))}
        </select>

        <select
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
        >
          <option value="all">All Levels</option>
          <option value="error">Error</option>
          <option value="warn">Warning</option>
          <option value="info">Info</option>
          <option value="debug">Debug</option>
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter log messages..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
          />
        </div>
      </div>

      {/* Terminal Viewer */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 h-[520px] overflow-y-auto font-mono text-[11px] text-slate-300 space-y-1 shadow-inner">
        {!available ? (
          <div className="h-full flex items-center justify-center text-slate-500">
            Log file is not present on this host ({sourceId}).
          </div>
        ) : entries.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-500">
            Waiting for log entries...
          </div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className="flex items-start gap-2 hover:bg-slate-900/70 px-2 py-0.5 rounded">
              <span className={`font-bold uppercase w-11 shrink-0 ${levelColor(entry.level)}`}>
                [{entry.level}]
              </span>
              <span className="whitespace-pre-wrap break-all">{entry.message}</span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}

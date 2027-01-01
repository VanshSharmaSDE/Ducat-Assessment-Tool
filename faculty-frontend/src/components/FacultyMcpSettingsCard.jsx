import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import {
  Plug,
  KeyRound,
  Copy,
  Check,
  Trash2,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';

function getMcpEndpointUrl() {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    return `${envUrl.trim().replace(/\/api\/?$/, '').replace(/\/$/, '')}/mcp`;
  }
  if (typeof window !== 'undefined' && window.location) {
    const { protocol, hostname } = window.location;
    // In local dev, backend runs on port 5000 while Vite runs on 5175
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `${protocol}//${hostname}:5000/mcp`;
    }
    const rootHost = hostname.replace(/^(www|admin|faculty|student)\./, '');
    return `${protocol}//api.${rootHost}/mcp`;
  }
  return 'https://api.skillcodex.tech/mcp';
}

export default function FacultyMcpSettingsCard() {
  const { user } = useAuth();
  const isMcpEnabled = Boolean(user?.mcpEnabled);

  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  const [newRawToken, setNewRawToken] = useState(null);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState(null);

  const mcpUrl = getMcpEndpointUrl();

  const fetchTokens = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/mcp-tokens');
      setTokens(res.data?.data?.tokens || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load MCP tokens.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isMcpEnabled) {
      fetchTokens();
    } else {
      setLoading(false);
    }
  }, [fetchTokens, isMcpEnabled]);

  const handleCopy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch (e) {
      console.error('Copy failed', e);
    }
  };

  const handleCreateToken = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    setNewRawToken(null);
    try {
      const res = await api.post('/mcp-tokens', {
        label: label.trim() || 'Claude / ChatGPT Connection',
      });
      const created = res.data?.data?.token;
      const rawToken = res.data?.data?.rawToken;
      setNewRawToken(rawToken);
      setLabel('');
      if (created) {
        setTokens((prev) => [created, ...prev]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate MCP token.');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id) => {
    setRevokingId(id);
    setError('');
    try {
      await api.delete(`/mcp-tokens/${id}`);
      setTokens((prev) => prev.filter((t) => t._id !== id));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to revoke MCP token.');
    } finally {
      setRevokingId(null);
    }
  };

  const configSnippet = JSON.stringify(
    {
      mcpServers: {
        'codeassess-faculty': {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${newRawToken || 'YOUR_MCP_TOKEN_HERE'}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <section data-tour="faculty-mcp-card" className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
      <div className="px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            MCP (Beta)
          </h2>
        </div>
      </div>

      <div className="p-6 space-y-5">
        {!isMcpEnabled ? (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                MCP Access Not Enabled
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                AI Assistant (MCP) access is currently disabled for your faculty account. Please ask your system administrator to enable it in Admin Settings.
              </p>
            </div>
          </div>
        ) : (
        <>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Plug className="w-4 h-4 text-[#4f6bf7]" />
            <span>Connect Claude or ChatGPT to Create Draft Exams & Questions</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
            Generate a personal MCP token to let your own Claude or ChatGPT create MCQs, coding questions (with test cases), and{' '}
            <strong className="text-slate-700 dark:text-slate-200">DRAFT</strong> exams directly in your account. Nothing is ever published automatically.
          </p>
        </div>

        {/* MCP Endpoint URL */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            MCP Server URL
          </label>
          <div className="flex items-center gap-2">
            <code className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-200 truncate">
              {mcpUrl}
            </code>
            <button
              type="button"
              onClick={() => handleCopy(mcpUrl, 'url')}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
            >
              {copiedKey === 'url' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Generate New Token Form */}
        <form onSubmit={handleCreateToken} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Connection label (e.g., Claude Desktop, ChatGPT)"
            maxLength={80}
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#4f6bf7] focus:ring-2 focus:ring-[#4f6bf7]/20"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#4f6bf7] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm shadow-[#4f6bf7]/25 transition-all cursor-pointer shrink-0"
          >
            {creating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <KeyRound className="w-3.5 h-3.5" />
            )}
            <span>{creating ? 'Generating...' : 'Generate Token'}</span>
          </button>
        </form>

        {/* Newly Generated Token Alert (Shown Once) */}
        {newRawToken && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
            <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              Token generated — copy it now! For security, it will not be shown again.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-xs font-mono text-slate-800 dark:text-slate-100 break-all">
                {newRawToken}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(newRawToken, 'token')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                {copiedKey === 'token' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'token' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Active Tokens List */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active Tokens ({tokens.length})
          </p>
          {loading ? (
            <div className="py-4 text-xs text-slate-400 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading tokens...</span>
            </div>
          ) : tokens.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-2">
              No active MCP tokens yet. Generate one above to connect Claude or ChatGPT.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
              {tokens.map((t) => (
                <div
                  key={t._id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 bg-slate-50/40 dark:bg-slate-800/30"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {t.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {t.tokenPrefix}
                      <span className="font-sans ml-2">
                        • Created {new Date(t.createdAt).toLocaleDateString()}
                        {t.lastUsedAt
                          ? ` • Last used ${new Date(t.lastUsedAt).toLocaleDateString()}`
                          : ' • Never used'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={revokingId === t._id}
                    onClick={() => handleRevoke(t._id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200/70 dark:border-rose-900/60 transition-colors cursor-pointer self-start sm:self-center shrink-0 disabled:opacity-50"
                  >
                    {revokingId === t._id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    <span>Revoke</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Config Snippet */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              MCP Client Configuration (JSON)
            </label>
            <button
              type="button"
              onClick={() => handleCopy(configSnippet, 'config')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4f6bf7] hover:underline cursor-pointer"
            >
              {copiedKey === 'config' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
            {configSnippet}
          </pre>
        </div>
        </>
        )}
      </div>
    </section>
  );
}

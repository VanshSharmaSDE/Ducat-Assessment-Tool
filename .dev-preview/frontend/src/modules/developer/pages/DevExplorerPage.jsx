import React, { useState, useEffect, useCallback } from 'react';
import Editor, { DiffEditor } from '@monaco-editor/react';
import devApi from '../api/devApi';
import { useTheme } from '../../../context/ThemeContext';
import { StatusBadge, ConfirmModal } from '../components/DevUI';
import {
  Compass,
  FileCode,
  Layers,
  Route as RouteIcon,
  Component,
  Play,
  Square,
  RotateCw,
  Monitor,
  Tablet,
  Smartphone,
  Maximize2,
  Minimize2,
  Save,
  Hammer,
  Rocket,
  X,
  Search,
  GitCompare,
  Trash2,
} from 'lucide-react';

export default function DevExplorerPage() {
  const { isDark } = useTheme();
  const [structure, setStructure] = useState(null);
  const [explorerTab, setExplorerTab] = useState('routes'); // 'routes' | 'pages' | 'components' | 'layouts'
  const [search, setSearch] = useState('');

  // Multi-tab Monaco Editor
  const [openTabs, setOpenTabs] = useState([]); // { path, name, content, prodContent, savedContent }
  const [activeTabPath, setActiveTabPath] = useState(null);
  const [diffMode, setDiffMode] = useState(false);

  // Isolated Vite Preview Server
  const [preview, setPreview] = useState({ status: 'stopped', port: 5174, url: 'http://127.0.0.1:5174', logs: [] });
  const [previewRoute, setPreviewRoute] = useState('/login');
  const [previewRole, setPreviewRole] = useState('PUBLIC');
  const [viewportMode, setViewportMode] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  // Bottom Panel: Build & Changes
  const [bottomTab, setBottomTab] = useState('changes'); // 'changes' | 'build' | 'logs'
  const [changes, setChanges] = useState([]);
  const [buildOutput, setBuildOutput] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeploy, setConfirmDeploy] = useState(false);
  const [toast, setToast] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [structRes, prevRes, chRes] = await Promise.all([
        devApi.get('/explorer/structure'),
        devApi.get('/explorer/preview/status'),
        devApi.get('/explorer/changes'),
      ]);
      setStructure(structRes.data?.data);
      setPreview(prevRes.data?.data || { status: 'stopped', logs: [] });
      setChanges(chRes.data?.data || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openFileInEditor = async (sourceFile, routePath = null, allowedRoles = null) => {
    if (routePath) {
      setPreviewRoute(routePath.replace(/:\w+/g, 'demo-id'));
      if (allowedRoles?.length) {
        setPreviewRole(allowedRoles[0]);
      }
    }
    if (!sourceFile) return;

    const existing = openTabs.find((t) => t.path === sourceFile);
    if (existing) {
      setActiveTabPath(sourceFile);
      return;
    }

    try {
      const res = await devApi.get(`/explorer/file?path=${encodeURIComponent(sourceFile)}`);
      const f = res.data?.data;
      const newTab = {
        path: f.path,
        name: f.path.split('/').pop(),
        content: f.content,
        savedContent: f.content,
        prodContent: f.prodContent,
      };
      setOpenTabs((prev) => [...prev, newTab]);
      setActiveTabPath(f.path);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Failed to open file' });
    }
  };

  const activeTab = openTabs.find((t) => t.path === activeTabPath) || null;

  const updateActiveContent = (val) => {
    setOpenTabs((prev) =>
      prev.map((t) => (t.path === activeTabPath ? { ...t, content: val ?? '' } : t))
    );
  };

  const saveToIsolatedPreview = async () => {
    if (!activeTab) return;
    setBusy(true);
    try {
      await devApi.put('/explorer/file', { path: activeTab.path, content: activeTab.content });
      setOpenTabs((prev) =>
        prev.map((t) => (t.path === activeTab.path ? { ...t, savedContent: activeTab.content } : t))
      );
      const chRes = await devApi.get('/explorer/changes');
      setChanges(chRes.data?.data || []);
      setToast({ type: 'success', text: `Saved "${activeTab.name}" to isolated preview workspace.` });
      setIframeKey((k) => k + 1);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Failed to save preview file' });
    } finally {
      setBusy(false);
    }
  };

  const startPreview = async () => {
    setBusy(true);
    try {
      const res = await devApi.post('/explorer/preview/start');
      setPreview(res.data?.data);
      setIframeKey((k) => k + 1);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Failed to start preview server' });
    } finally {
      setBusy(false);
    }
  };

  const stopPreview = async () => {
    const res = await devApi.post('/explorer/preview/stop');
    setPreview(res.data?.data);
  };

  const validateBuild = async () => {
    setBusy(true);
    setBottomTab('build');
    try {
      const res = await devApi.post('/explorer/validate-build');
      setBuildOutput(res.data?.data);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Build validation error' });
    } finally {
      setBusy(false);
    }
  };

  const discardChange = async (filePath) => {
    await devApi.post('/explorer/discard', { path: filePath });
    const chRes = await devApi.get('/explorer/changes');
    setChanges(chRes.data?.data || []);
    setOpenTabs((prev) => prev.filter((t) => t.path !== filePath));
    setToast({ type: 'success', text: `Discarded preview changes for ${filePath}` });
  };

  const deployChanges = async () => {
    setBusy(true);
    try {
      const res = await devApi.post('/explorer/deploy');
      setToast({
        type: 'success',
        text: `Deployed ${res.data?.data?.deployedCount} file(s) to production with automatic backups!`,
      });
      setChanges([]);
      setConfirmDeploy(false);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Deployment failed' });
      if (err.response?.data?.buildOutput) {
        setBuildOutput({ success: false, stderr: err.response.data.buildOutput });
        setBottomTab('build');
      }
      setConfirmDeploy(false);
    } finally {
      setBusy(false);
    }
  };

  const q = search.toLowerCase();
  const filteredRoutes = (structure?.routes || []).filter(
    (r) => r.path.toLowerCase().includes(q) || r.component.toLowerCase().includes(q)
  );
  const filteredPages = (structure?.pages || []).filter(
    (p) => p.name.toLowerCase().includes(q) || (p.route || '').toLowerCase().includes(q)
  );
  const filteredComponents = (structure?.components || []).filter((c) =>
    c.name.toLowerCase().includes(q)
  );
  const filteredLayouts = (structure?.layouts || []).filter((l) =>
    l.name.toLowerCase().includes(q)
  );

  const iframeSrc = `${preview.url}${previewRoute}${previewRoute.includes('?') ? '&' : '?'}devPreviewRole=${previewRole}`;
  const viewportWidthClass =
    viewportMode === 'mobile' ? 'w-[375px]' : viewportMode === 'tablet' ? 'w-[768px]' : 'w-full';

  return (
    <div className="p-4 md:p-5 max-w-[1600px] mx-auto space-y-4">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#4f6bf7]" /> Application Explorer &amp; Live IDE Preview
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Dynamic React route &amp; component inspector • Isolated Vite preview ({preview.status}) • Production untouched until deployed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {preview.status === 'running' ? (
            <button
              onClick={stopPreview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 border border-rose-200 dark:border-rose-800 text-xs font-bold cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" /> Stop Preview Server
            </button>
          ) : (
            <button
              onClick={startPreview}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" /> Start Isolated Preview
            </button>
          )}

          <button
            onClick={validateBuild}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Hammer className="w-3.5 h-3.5 text-amber-500" /> Validate Build
          </button>

          <button
            onClick={() => setConfirmDeploy(true)}
            disabled={busy || changes.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#4f6bf7] hover:bg-blue-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <Rocket className="w-3.5 h-3.5" /> Deploy ({changes.length})
          </button>
        </div>
      </div>

      {toast && (
        <div className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
          toast.type === 'error'
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 text-rose-700'
            : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-700'
        }`}>
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Main 3-Panel IDE Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-[580px]">
        {/* LEFT PANEL: Application Explorer */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col overflow-hidden">
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 space-y-2">
            <div className="grid grid-cols-4 gap-1 text-[11px] font-bold">
              {[
                ['routes', 'Routes', RouteIcon],
                ['pages', 'Pages', FileCode],
                ['components', 'Comp', Component],
                ['layouts', 'Layout', Layers],
              ].map(([id, lbl]) => (
                <button
                  key={id}
                  onClick={() => setExplorerTab(id)}
                  className={`py-1.5 rounded-lg cursor-pointer transition-colors ${
                    explorerTab === id
                      ? 'bg-[#4f6bf7] text-white'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Filter ${explorerTab}...`}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 max-h-[500px]">
            {explorerTab === 'routes' &&
              filteredRoutes.map((r, i) => (
                <button
                  key={i}
                  onClick={() => openFileInEditor(r.sourceFile, r.path, r.allowedRoles)}
                  className="w-full text-left px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#4f6bf7] truncate">{r.path}</span>
                    <StatusBadge status={r.authRequired ? 'protected' : 'active'} label={r.allowedRoles?.[0] || 'AUTH'} />
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{r.component} • {r.layout}</p>
                </button>
              ))}

            {explorerTab === 'pages' &&
              filteredPages.map((p) => (
                <button
                  key={p.sourceFile}
                  onClick={() => openFileInEditor(p.sourceFile, p.route, p.allowedRoles)}
                  className="w-full text-left px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 space-y-0.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{p.name}</span>
                    <StatusBadge status={p.authRequired ? 'protected' : 'active'} label={p.category} />
                  </div>
                  <p className="text-[10px] font-mono text-slate-400 truncate">{p.route || p.sourceFile}</p>
                </button>
              ))}

            {explorerTab === 'components' &&
              filteredComponents.map((c) => (
                <button
                  key={c.sourceFile}
                  onClick={() => openFileInEditor(c.sourceFile)}
                  className="w-full text-left px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 space-y-0.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{c.name}</span>
                    <span className="text-[10px] text-slate-400">{c.usedIn?.length || 0} refs</span>
                  </div>
                  <p className="text-[10px] font-mono text-slate-400 truncate">{c.sourceFile}</p>
                </button>
              ))}

            {explorerTab === 'layouts' &&
              filteredLayouts.map((l) => (
                <button
                  key={l.sourceFile}
                  onClick={() => openFileInEditor(l.sourceFile)}
                  className="w-full text-left px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 space-y-0.5 cursor-pointer"
                >
                  <span className="text-xs font-bold block truncate">{l.name}</span>
                  <span className="text-[10px] font-mono text-slate-400 block truncate">{l.sourceFile}</span>
                </button>
              ))}
          </div>
        </div>

        {/* CENTER PANEL: Multi-Tab Monaco Code Editor */}
        <div className={`${fullscreenPreview ? 'hidden' : 'lg:col-span-5'} bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col overflow-hidden`}>
          {/* Tabs Bar */}
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 px-2 py-1.5 gap-2">
            <div className="flex items-center gap-1 overflow-x-auto">
              {openTabs.map((t) => {
                const dirty = t.content !== t.savedContent;
                return (
                  <div
                    key={t.path}
                    onClick={() => setActiveTabPath(t.path)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 ${
                      activeTabPath === t.path
                        ? 'bg-white dark:bg-slate-900 text-[#4f6bf7] shadow-xs border border-slate-200 dark:border-slate-700'
                        : 'text-slate-500 hover:bg-slate-200/50'
                    }`}
                  >
                    <span>{t.name}{dirty ? ' •' : ''}</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenTabs((prev) => prev.filter((x) => x.path !== t.path));
                        if (activeTabPath === t.path) setActiveTabPath(null);
                      }}
                      className="hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>

            {activeTab && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setDiffMode(!diffMode)}
                  className={`p-1.5 rounded-lg text-xs cursor-pointer ${diffMode ? 'bg-[#4f6bf7] text-white' : 'text-slate-500 hover:bg-slate-200/60'}`}
                  title="Toggle Production Diff"
                >
                  <GitCompare className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={saveToIsolatedPreview}
                  disabled={busy || activeTab.content === activeTab.savedContent}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#4f6bf7] text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                >
                  <Save className="w-3 h-3" /> Save Preview
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 min-h-[500px]">
            {!activeTab ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center text-slate-400 text-xs">
                <FileCode className="w-10 h-10 mb-2 opacity-40" />
                <p className="font-semibold text-slate-600 dark:text-slate-300">Select any route, page, or component</p>
                <p className="mt-1">Edits save to the isolated preview workspace without affecting production.</p>
              </div>
            ) : diffMode ? (
              <DiffEditor
                height="520px"
                language="javascript"
                original={activeTab.prodContent}
                modified={activeTab.content}
                theme={isDark ? 'vs-dark' : 'light'}
                options={{ readOnly: true, minimap: { enabled: false }, fontSize: 12 }}
              />
            ) : (
              <Editor
                height="520px"
                language="javascript"
                value={activeTab.content}
                onChange={updateActiveContent}
                theme={isDark ? 'vs-dark' : 'light'}
                options={{ minimap: { enabled: false }, fontSize: 12, automaticLayout: true }}
              />
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Live Isolated Preview */}
        <div className={`${fullscreenPreview ? 'lg:col-span-9' : 'lg:col-span-4'} bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col overflow-hidden`}>
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <select
                value={previewRole}
                onChange={(e) => {
                  setPreviewRole(e.target.value);
                  setIframeKey((k) => k + 1);
                }}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold"
              >
                <option value="PUBLIC">Context: Public Visitor</option>
                <option value="USER">Context: Candidate</option>
                <option value="FACULTY">Context: Faculty</option>
                <option value="ADMIN">Context: Admin</option>
                <option value="DEVELOPER">Context: Developer</option>
              </select>

              <div className="flex items-center gap-1">
                <button onClick={() => setViewportMode('desktop')} className={`p-1.5 rounded-lg cursor-pointer ${viewportMode === 'desktop' ? 'bg-[#4f6bf7] text-white' : 'text-slate-400'}`} title="Desktop"><Monitor className="w-3.5 h-3.5" /></button>
                <button onClick={() => setViewportMode('tablet')} className={`p-1.5 rounded-lg cursor-pointer ${viewportMode === 'tablet' ? 'bg-[#4f6bf7] text-white' : 'text-slate-400'}`} title="Tablet"><Tablet className="w-3.5 h-3.5" /></button>
                <button onClick={() => setViewportMode('mobile')} className={`p-1.5 rounded-lg cursor-pointer ${viewportMode === 'mobile' ? 'bg-[#4f6bf7] text-white' : 'text-slate-400'}`} title="Mobile"><Smartphone className="w-3.5 h-3.5" /></button>
                <button onClick={() => setIframeKey((k) => k + 1)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer" title="Refresh"><RotateCw className="w-3.5 h-3.5" /></button>
                <button onClick={() => setFullscreenPreview(!fullscreenPreview)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer" title="Fullscreen">
                  {fullscreenPreview ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-mono text-slate-400 truncate flex-1">{previewRoute}</span>
              <StatusBadge status={preview.status} />
            </div>
          </div>

          <div className="flex-1 bg-slate-100 dark:bg-slate-950 flex items-center justify-center overflow-auto p-2 min-h-[480px]">
            {preview.status !== 'running' ? (
              <div className="text-center p-6 space-y-3 max-w-xs">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Isolated Vite Preview Server is stopped
                </p>
                <p className="text-[11px] text-slate-400">
                  Start the isolated preview server to inspect live HMR updates and protected pages safely.
                </p>
                <button
                  onClick={startPreview}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Start Preview Server
                </button>
              </div>
            ) : (
              <iframe
                key={iframeKey}
                src={iframeSrc}
                title="Isolated Developer Preview"
                className={`${viewportWidthClass} h-full min-h-[480px] bg-white rounded-xl border border-slate-200 dark:border-slate-800 shadow-md transition-all`}
              />
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM PANEL: Changes, Build Output, Preview Logs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="flex items-center gap-4 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 text-xs font-bold">
          <button
            onClick={() => setBottomTab('changes')}
            className={`cursor-pointer ${bottomTab === 'changes' ? 'text-[#4f6bf7]' : 'text-slate-400'}`}
          >
            Pending Changes ({changes.length})
          </button>
          <button
            onClick={() => setBottomTab('build')}
            className={`cursor-pointer ${bottomTab === 'build' ? 'text-[#4f6bf7]' : 'text-slate-400'}`}
          >
            Build Output
          </button>
          <button
            onClick={() => setBottomTab('logs')}
            className={`cursor-pointer ${bottomTab === 'logs' ? 'text-[#4f6bf7]' : 'text-slate-400'}`}
          >
            Preview Server Logs ({preview.logs?.length || 0})
          </button>
        </div>

        <div className="p-4 max-h-52 overflow-y-auto text-xs">
          {bottomTab === 'changes' && (
            changes.length === 0 ? (
              <p className="text-slate-400">No modified files in the isolated preview workspace.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {changes.map((c) => (
                  <div key={c.path} className="py-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <StatusBadge status={c.status} />
                      <span className="font-mono font-semibold truncate">{c.path}</span>
                    </div>
                    <button
                      onClick={() => discardChange(c.path)}
                      className="inline-flex items-center gap-1 text-rose-600 hover:underline cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Discard
                    </button>
                  </div>
                ))}
              </div>
            )
          )}

          {bottomTab === 'build' && (
            !buildOutput ? (
              <p className="text-slate-400">Click "Validate Build" to test-compile the preview workspace.</p>
            ) : (
              <pre className="font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                {buildOutput.stdout || buildOutput.stderr}
              </pre>
            )
          )}

          {bottomTab === 'logs' && (
            <div className="font-mono text-[11px] space-y-0.5 text-slate-500">
              {(preview.logs || []).map((l) => (
                <div key={l.id}>{l.message}</div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirmDeploy}
        title="Deploy Approved Preview Changes"
        message={`This will validate the build, create automatic versioned backups of ${changes.length} file(s), apply them to production frontend/src, and rebuild the production bundle. Proceed?`}
        confirmLabel="Validate & Deploy"
        loading={busy}
        onConfirm={deployChanges}
        onCancel={() => setConfirmDeploy(false)}
      />
    </div>
  );
}

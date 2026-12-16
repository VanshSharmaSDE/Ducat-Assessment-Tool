import React, { useState, useEffect, useCallback, useRef } from 'react';
import Editor from '@monaco-editor/react';
import devApi, { getDevStreamUrl } from '../api/devApi';
import { useTheme } from '../../../context/ThemeContext';
import { ConfirmModal, StatusBadge, formatBytes } from '../components/DevUI';
import {
  Folder,
  FileCode,
  ChevronRight,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  Download,
  Upload,
  Edit3,
  History,
  Lock,
  X,
  FolderPlus,
  FilePlus,
} from 'lucide-react';

function getMonacoLang(ext = '') {
  const map = {
    '.js': 'javascript',
    '.jsx': 'javascript',
    '.ts': 'typescript',
    '.tsx': 'typescript',
    '.json': 'json',
    '.html': 'html',
    '.css': 'css',
    '.scss': 'scss',
    '.md': 'markdown',
    '.sql': 'sql',
    '.sh': 'shell',
    '.yml': 'yaml',
    '.yaml': 'yaml',
  };
  return map[ext.toLowerCase()] || 'plaintext';
}

export default function DevFileManagerPage() {
  const { isDark } = useTheme();
  const [currentPath, setCurrentPath] = useState('');
  const [items, setItems] = useState([]);
  const [loadingDir, setLoadingDir] = useState(true);

  const [activeFile, setActiveFile] = useState(null);
  const [editorContent, setEditorContent] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [saving, setSaving] = useState(false);

  const [toast, setToast] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmConfigSave, setConfirmConfigSave] = useState(false);
  const [createModal, setCreateModal] = useState(null); // 'file' | 'directory'
  const [newEntryName, setNewEntryName] = useState('');
  const [renameModal, setRenameModal] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [backupsOpen, setBackupsOpen] = useState(false);
  const [backups, setBackups] = useState([]);
  const fileUploadRef = useRef(null);

  const loadDirectory = useCallback(async (dirPath = '') => {
    setLoadingDir(true);
    try {
      const res = await devApi.get(`/files/list?path=${encodeURIComponent(dirPath)}`);
      setCurrentPath(res.data?.data?.currentPath || '');
      setItems(res.data?.data?.items || []);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Failed to list directory' });
    } finally {
      setLoadingDir(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory('');
  }, [loadDirectory]);

  const openFile = async (item) => {
    if (item.type === 'directory') {
      loadDirectory(item.path);
      return;
    }
    try {
      const res = await devApi.get(`/files/read?path=${encodeURIComponent(item.path)}`);
      const f = res.data?.data;
      setActiveFile(f);
      setEditorContent(f.content);
      setOriginalContent(f.content);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Cannot open file' });
    }
  };

  const handleSave = async (confirmedConfig = false) => {
    if (!activeFile) return;
    if (activeFile.isConfig && !confirmedConfig) {
      setConfirmConfigSave(true);
      return;
    }
    setSaving(true);
    try {
      await devApi.put('/files/write', {
        path: activeFile.path,
        content: editorContent,
        confirmConfigChange: confirmedConfig || activeFile.isConfig,
      });
      setOriginalContent(editorContent);
      setConfirmConfigSave(false);
      setToast({ type: 'success', text: `Saved "${activeFile.name}" (automatic backup created)` });
      loadDirectory(currentPath);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Failed to save file' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newEntryName.trim()) return;
    try {
      await devApi.post('/files/create', {
        parentPath: currentPath,
        name: newEntryName.trim(),
        type: createModal,
        content: '',
      });
      setCreateModal(null);
      setNewEntryName('');
      loadDirectory(currentPath);
      setToast({ type: 'success', text: `Created ${createModal} successfully` });
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Creation failed' });
    }
  };

  const handleRename = async (e) => {
    e.preventDefault();
    if (!renameModal || !renameValue.trim()) return;
    try {
      await devApi.post('/files/rename', { path: renameModal.path, newName: renameValue.trim() });
      setRenameModal(null);
      loadDirectory(currentPath);
      setToast({ type: 'success', text: 'Renamed successfully' });
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Rename failed' });
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await devApi.delete('/files/delete', { data: { path: confirmDelete.path } });
      if (activeFile?.path === confirmDelete.path) {
        setActiveFile(null);
      }
      setToast({ type: 'success', text: `Deleted "${confirmDelete.name}" (backup saved)` });
      loadDirectory(currentPath);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Delete failed' });
    } finally {
      setConfirmDelete(null);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('targetDir', currentPath);
    formData.append('file', file);
    try {
      await devApi.post('/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setToast({ type: 'success', text: `Uploaded "${file.name}"` });
      loadDirectory(currentPath);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Upload failed' });
    } finally {
      e.target.value = '';
    }
  };

  const openBackups = async () => {
    setBackupsOpen(true);
    try {
      const res = await devApi.get('/files/backups');
      setBackups(res.data?.data || []);
    } catch {
      setBackups([]);
    }
  };

  const handleRestoreBackup = async (backupId) => {
    try {
      const res = await devApi.post('/files/backups/restore', { backupId });
      setToast({ type: 'success', text: `Restored ${res.data?.data?.restoredPath}` });
      setBackupsOpen(false);
      loadDirectory(currentPath);
    } catch (err) {
      setToast({ type: 'error', text: err.response?.data?.message || 'Restore failed' });
    }
  };

  const isDirty = activeFile && editorContent !== originalContent;
  const breadcrumbs = currentPath ? currentPath.split('/') : [];

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Secure File Manager
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Authorized workspace browser with automatic versioned backups (.env &amp; DevGuard protected)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setCreateModal('file')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <FilePlus className="w-3.5 h-3.5 text-[#4f6bf7]" /> New File
          </button>
          <button
            onClick={() => setCreateModal('directory')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 text-amber-500" /> New Folder
          </button>
          <button
            onClick={() => fileUploadRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-500" /> Upload
          </button>
          <input ref={fileUploadRef} type="file" className="hidden" onChange={handleUpload} />
          <button
            onClick={openBackups}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-indigo-500" /> Backups
          </button>
        </div>
      </div>

      {toast && (
        <div className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
          toast.type === 'error'
            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
        }`}>
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Split IDE Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[650px]">
        {/* Left: File Tree */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1 flex-wrap text-xs bg-slate-50/70 dark:bg-slate-800/30">
            <button
              onClick={() => loadDirectory('')}
              className="font-bold text-[#4f6bf7] hover:underline cursor-pointer"
            >
              root
            </button>
            {breadcrumbs.map((seg, idx) => {
              const target = breadcrumbs.slice(0, idx + 1).join('/');
              return (
                <React.Fragment key={target}>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  <button
                    onClick={() => loadDirectory(target)}
                    className="font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                  >
                    {seg}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {loadingDir ? (
              <div className="p-6 text-center text-xs text-slate-400">Loading directory...</div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">Empty directory</div>
            ) : (
              items.map((item) => (
                <div
                  key={item.path}
                  className={`flex items-center justify-between px-3.5 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40 group ${
                    activeFile?.path === item.path ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                  }`}
                >
                  <button
                    onClick={() => openFile(item)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {item.type === 'directory' ? (
                      <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : (
                      <FileCode className="w-4 h-4 text-[#4f6bf7] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 dark:text-slate-100 truncate flex items-center gap-1.5">
                        {item.name}
                        {item.isDevGuardProtected && <Lock className="w-3 h-3 text-amber-500" title="DevGuard Protected" />}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {item.type === 'directory' ? 'Folder' : `${formatBytes(item.sizeBytes)} • ${item.extension || 'file'}`}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100">
                    {item.type === 'file' && (
                      <a
                        href={getDevStreamUrl(`/files/download?path=${encodeURIComponent(item.path)}`)}
                        className="p-1 text-slate-400 hover:text-[#4f6bf7] rounded"
                        title="Download"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {!item.isDevGuardProtected && (
                      <>
                        <button
                          onClick={() => {
                            setRenameModal(item);
                            setRenameValue(item.name);
                          }}
                          className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded cursor-pointer"
                          title="Rename"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(item)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Monaco Code Editor */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col overflow-hidden">
          {!activeFile ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <FileCode className="w-12 h-12 mb-3 opacity-40" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Select a file to inspect or edit</p>
              <p className="text-xs mt-1">All edits automatically generate a versioned backup before saving.</p>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/30">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {activeFile.path}
                  </span>
                  {isDirty && <StatusBadge status="modified" label="Unsaved" />}
                  {activeFile.isDevGuardProtected && <StatusBadge status="protected" label="Read-Only (DevGuard)" />}
                </div>

                {!activeFile.isDevGuardProtected && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setEditorContent(originalContent)}
                      disabled={!isDirty}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 disabled:opacity-40 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Discard
                    </button>
                    <button
                      onClick={() => handleSave(false)}
                      disabled={!isDirty || saving}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#4f6bf7] hover:bg-blue-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex-1 min-h-[540px]">
                <Editor
                  height="560px"
                  language={getMonacoLang(activeFile.extension)}
                  value={editorContent}
                  onChange={(val) => setEditorContent(val ?? '')}
                  theme={isDark ? 'vs-dark' : 'light'}
                  options={{
                    readOnly: activeFile.isDevGuardProtected,
                    minimap: { enabled: false },
                    fontSize: 13,
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                  }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modals */}
      <ConfirmModal
        open={Boolean(confirmDelete)}
        title="Confirm File Deletion"
        message={`Delete "${confirmDelete?.path}"? A versioned backup will be created before removal.`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />

      <ConfirmModal
        open={confirmConfigSave}
        title="Confirm Configuration Change"
        message={`"${activeFile?.path}" is a configuration file. Confirm you want to overwrite it (a backup will be saved automatically).`}
        confirmLabel="Confirm & Save"
        onConfirm={() => handleSave(true)}
        onCancel={() => setConfirmConfigSave(false)}
      />

      {createModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <form onSubmit={handleCreate} className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold">Create {createModal === 'directory' ? 'Folder' : 'File'}</h3>
            <input
              autoFocus
              value={newEntryName}
              onChange={(e) => setNewEntryName(e.target.value)}
              placeholder={createModal === 'directory' ? 'folder-name' : 'example.js'}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateModal(null)} className="px-3 py-1.5 text-xs rounded-xl cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-[#4f6bf7] text-white text-xs font-bold rounded-xl cursor-pointer">Create</button>
            </div>
          </form>
        </div>
      )}

      {renameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <form onSubmit={handleRename} className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold">Rename {renameModal.name}</h3>
            <input
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameModal(null)} className="px-3 py-1.5 text-xs rounded-xl cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-[#4f6bf7] text-white text-xs font-bold rounded-xl cursor-pointer">Rename</button>
            </div>
          </form>
        </div>
      )}

      {backupsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold">Versioned File Backups</h3>
              <button onClick={() => setBackupsOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 max-h-[60vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {backups.length === 0 ? (
                <p className="py-6 text-center text-slate-400">No backups created yet.</p>
              ) : (
                backups.map((b) => (
                  <div key={b.backupId} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono font-bold truncate">{b.originalRelativePath}</p>
                      <p className="text-[11px] text-slate-400">{b.reason} • {new Date(b.createdAt).toLocaleString()}</p>
                    </div>
                    <button
                      onClick={() => handleRestoreBackup(b.backupId)}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#4f6bf7] font-bold hover:bg-blue-100 shrink-0 cursor-pointer"
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

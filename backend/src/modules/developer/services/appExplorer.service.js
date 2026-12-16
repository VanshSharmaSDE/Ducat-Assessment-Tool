import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { FRONTEND_ROOT, DEV_PREVIEW_DIR, PROJECT_ROOT } from '../utils/pathSecurity.js';
import { createFileBackup } from './backupManager.service.js';
import { runAllowlistedCommand } from '../utils/commandAllowlist.js';

const FRONTEND_SRC = path.join(FRONTEND_ROOT, 'src');

// Live Preview Vite Process State
let previewProc = null;
let previewLogs = [];
let previewStatus = 'stopped'; // 'stopped' | 'starting' | 'running' | 'error'
const PREVIEW_PORT = parseInt(process.env.DEV_PREVIEW_PORT || '5174', 10);

function appendPreviewLog(type, text) {
  const lines = String(text || '').split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    previewLogs.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      type,
      message: line,
    });
  }
  if (previewLogs.length > 300) {
    previewLogs = previewLogs.slice(-300);
  }
}

function walkJsxFiles(dir, baseDir = FRONTEND_SRC) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkJsxFiles(full, baseDir));
    } else if (/\.(jsx|tsx|js|ts)$/.test(entry.name)) {
      results.push({
        absolutePath: full,
        relativePath: path.relative(PROJECT_ROOT, full).replace(/\\/g, '/'),
        srcRelativePath: path.relative(baseDir, full).replace(/\\/g, '/'),
        name: entry.name.replace(/\.(jsx|tsx|js|ts)$/, ''),
      });
    }
  }
  return results;
}

function extractPropsFromSource(content) {
  const fnMatch = content.match(
    /(?:export\s+default\s+)?function\s+\w+\s*\(\s*\{([^}]+)\}/
  );
  if (!fnMatch) return [];
  return fnMatch[1]
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const [name, defaultVal] = p.split('=').map((s) => s.trim());
      return { name, defaultValue: defaultVal || null };
    });
}

function extractImports(content) {
  const imports = [];
  const cssImports = [];
  const re = /import\s+(?:[\s\S]*?)\s+from\s+['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(content)) !== null) {
    const target = m[1] || m[2];
    if (!target) continue;
    if (/\.(css|scss)$/.test(target)) {
      cssImports.push(target);
    } else {
      imports.push(target);
    }
  }
  return { imports, cssImports };
}

/**
 * Dynamically parses frontend/src/App.jsx to extract all React Router routes,
 * nested layouts, RequireAuth roles, and component source mappings.
 */
function parseRoutesFromAppJsx() {
  const appJsxPath = path.join(FRONTEND_SRC, 'App.jsx');
  if (!fs.existsSync(appJsxPath)) return [];

  const content = fs.readFileSync(appJsxPath, 'utf8');

  // Map imported component names -> resolved file path
  const importMap = new Map();
  const importRe = /import\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g;
  let im;
  while ((im = importRe.exec(content)) !== null) {
    const [, compName, importPath] = im;
    if (importPath.startsWith('.')) {
      const resolvedBase = path.resolve(path.dirname(appJsxPath), importPath);
      const candidates = [
        resolvedBase,
        `${resolvedBase}.jsx`,
        `${resolvedBase}.tsx`,
        `${resolvedBase}.js`,
        path.join(resolvedBase, 'index.jsx'),
      ];
      const found = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
      if (found) {
        importMap.set(compName, path.relative(PROJECT_ROOT, found).replace(/\\/g, '/'));
      }
    }
  }

  // Lazy-loaded components
  const lazyRe = /const\s+(\w+)\s*=\s*(?:React\.)?lazy\(\(\)\s*=>\s*import\(['"]([^'"]+)['"]\)\)/g;
  const lazySet = new Set();
  let lm;
  while ((lm = lazyRe.exec(content)) !== null) {
    lazySet.add(lm[1]);
    const resolvedBase = path.resolve(path.dirname(appJsxPath), lm[2]);
    const candidates = [`${resolvedBase}.jsx`, `${resolvedBase}.js`, resolvedBase];
    const found = candidates.find((c) => fs.existsSync(c));
    if (found) {
      importMap.set(lm[1], path.relative(PROJECT_ROOT, found).replace(/\\/g, '/'));
    }
  }

  // Parse <Route ...> blocks with simple stack tracking for nested layout & RequireAuth
  const lines = content.split(/\r?\n/);
  const routes = [];
  let currentLayout = null;
  let currentAllowedRoles = null;
  let currentParentPath = '';
  let insideLayoutRoute = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Detect RequireAuth allowedRoles={[...]}
    const rolesMatch = line.match(/allowedRoles=\{\[([^\]]+)\]\}/);
    if (rolesMatch) {
      currentAllowedRoles = rolesMatch[1]
        .split(',')
        .map((r) => r.replace(/['"\s]/g, ''))
        .filter(Boolean);
    }

    // Detect Layout element (<UserLayout />, <AdminLayout />, <ExamLayout />)
    const layoutMatch = line.match(/<(\w*Layout)\s*\/>/);
    if (layoutMatch) {
      currentLayout = layoutMatch[1];
      insideLayoutRoute = true;
    }

    // Detect parent path on layout Route
    if (insideLayoutRoute && line.includes('path="') && !line.includes('element=')) {
      const pm = line.match(/path="([^"]+)"/);
      if (pm) currentParentPath = pm[1].replace(/\/$/, '');
    }

    // Detect single-line or multi-line leaf Route
    const routeBlock = lines.slice(i, Math.min(i + 6, lines.length)).join(' ');
    if (line.trim().startsWith('<Route')) {
      const pathMatch = routeBlock.match(/path="([^"]+)"/);
      const isIndex = /\bindex\b/.test(routeBlock.split('>')[0]);
      const elemMatch = routeBlock.match(/element=\{<(\w+)/);
      const isRedirect = routeBlock.includes('<Navigate');

      if (elemMatch && !elemMatch[1].endsWith('Layout') && elemMatch[1] !== 'RequireAuth') {
        const compName = elemMatch[1];
        let routePath = pathMatch ? pathMatch[1] : isIndex ? currentParentPath || '/' : '';
        if (currentParentPath && routePath && !routePath.startsWith('/')) {
          routePath = `${currentParentPath}/${routePath}`;
        }
        if (!routePath) routePath = '/';

        const isPublic = !currentAllowedRoles && !routeBlock.includes('RequireAuth');
        routes.push({
          path: routePath,
          component: isRedirect ? 'Navigate (Redirect)' : compName,
          sourceFile: importMap.get(compName) || null,
          layout: currentLayout || 'None',
          authRequired: !isPublic,
          allowedRoles: currentAllowedRoles || (isPublic ? ['PUBLIC'] : ['AUTHENTICATED']),
          lazyLoaded: lazySet.has(compName),
          status: isRedirect ? 'redirect' : 'active',
        });
      }
    }

    if (line.includes('</Route>')) {
      currentLayout = null;
      currentAllowedRoles = null;
      currentParentPath = '';
      insideLayoutRoute = false;
    }
  }

  return routes;
}

export function exploreReactApplication() {
  const allFiles = walkJsxFiles(FRONTEND_SRC);
  const routes = parseRoutesFromAppJsx();
  const routeBySource = new Map();
  for (const r of routes) {
    if (r.sourceFile) routeBySource.set(r.sourceFile, r);
  }

  // Read contents to compute cross-references
  const fileContents = new Map();
  for (const f of allFiles) {
    try {
      fileContents.set(f.relativePath, fs.readFileSync(f.absolutePath, 'utf8'));
    } catch {
      fileContents.set(f.relativePath, '');
    }
  }

  const pages = [];
  const components = [];
  const layouts = [];

  for (const f of allFiles) {
    const content = fileContents.get(f.relativePath) || '';
    const { imports, cssImports } = extractImports(content);
    const props = extractPropsFromSource(content);

    // Discover where this file is imported
    const usedIn = [];
    for (const other of allFiles) {
      if (other.relativePath === f.relativePath) continue;
      const otherContent = fileContents.get(other.relativePath) || '';
      if (otherContent.includes(f.name)) {
        usedIn.push(other.relativePath);
      }
    }

    const routeMeta = routeBySource.get(f.relativePath);
    const baseItem = {
      name: f.name,
      sourceFile: f.relativePath,
      srcPath: f.srcRelativePath,
      imports,
      cssImports,
      props,
      usedIn,
    };

    if (f.srcRelativePath.startsWith('layouts/')) {
      layouts.push({ ...baseItem, category: 'Layout' });
    } else if (f.srcRelativePath.startsWith('pages/')) {
      pages.push({
        ...baseItem,
        category: routeMeta?.authRequired ? 'Protected Page' : 'Public Page',
        route: routeMeta?.path || null,
        allowedRoles: routeMeta?.allowedRoles || [],
        layout: routeMeta?.layout || null,
        authRequired: routeMeta?.authRequired ?? true,
      });
    } else if (f.srcRelativePath.startsWith('components/')) {
      components.push({
        ...baseItem,
        category: usedIn.length > 1 ? 'Shared Component' : 'Component',
      });
    }
  }

  return {
    routes,
    pages,
    components,
    layouts,
    summary: {
      totalRoutes: routes.length,
      protectedRoutes: routes.filter((r) => r.authRequired).length,
      publicRoutes: routes.filter((r) => !r.authRequired).length,
      totalPages: pages.length,
      totalComponents: components.length,
      totalLayouts: layouts.length,
    },
  };
}

// =========================================================================
// Isolated Live Preview Environment (.dev-preview/frontend)
// =========================================================================
export function ensurePreviewWorkspace() {
  const previewFrontend = path.join(DEV_PREVIEW_DIR, 'frontend');
  if (!fs.existsSync(previewFrontend)) {
    fs.mkdirSync(previewFrontend, { recursive: true });
    // Copy frontend files excluding node_modules and dist
    for (const entry of fs.readdirSync(FRONTEND_ROOT)) {
      if (entry === 'node_modules' || entry === 'dist') continue;
      fs.cpSync(path.join(FRONTEND_ROOT, entry), path.join(previewFrontend, entry), {
        recursive: true,
      });
    }
    // Symlink or junction node_modules so Vite runs immediately without duplicating 300MB
    const prodModules = path.join(FRONTEND_ROOT, 'node_modules');
    const prevModules = path.join(previewFrontend, 'node_modules');
    if (fs.existsSync(prodModules) && !fs.existsSync(prevModules)) {
      fs.symlinkSync(prodModules, prevModules, process.platform === 'win32' ? 'junction' : 'dir');
    }
  }
  return previewFrontend;
}

export function getPreviewStatus() {
  return {
    status: previewStatus,
    port: PREVIEW_PORT,
    url: `http://127.0.0.1:${PREVIEW_PORT}`,
    workspaceExists: fs.existsSync(path.join(DEV_PREVIEW_DIR, 'frontend')),
    logs: previewLogs.slice(-80),
  };
}

export async function startPreviewServer() {
  if (previewProc && previewStatus === 'running') {
    return getPreviewStatus();
  }

  const previewFrontend = ensurePreviewWorkspace();
  previewStatus = 'starting';
  previewLogs = [];
  appendPreviewLog('info', `Starting isolated Vite preview server on 127.0.0.1:${PREVIEW_PORT}...`);

  const viteBin = path.join(previewFrontend, 'node_modules', 'vite', 'bin', 'vite.js');
  previewProc = spawn(
    process.execPath,
    [viteBin, '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    {
      cwd: previewFrontend,
      env: { ...process.env, VITE_DEV_PREVIEW_MODE: 'true' },
      windowsHide: true,
    }
  );

  previewProc.stdout.on('data', (d) => {
    const txt = d.toString();
    appendPreviewLog('stdout', txt);
    if (txt.includes('Local:') || txt.includes(String(PREVIEW_PORT))) {
      previewStatus = 'running';
    }
  });

  previewProc.stderr.on('data', (d) => {
    appendPreviewLog('stderr', d.toString());
  });

  previewProc.on('exit', (code) => {
    appendPreviewLog('info', `Preview server exited with code ${code}`);
    previewStatus = 'stopped';
    previewProc = null;
  });

  // Give Vite up to 3.5s to bind
  await new Promise((r) => setTimeout(r, 2500));
  if (previewProc && previewStatus === 'starting') {
    previewStatus = 'running';
  }
  return getPreviewStatus();
}

export function stopPreviewServer() {
  if (previewProc) {
    previewProc.kill('SIGTERM');
    previewProc = null;
  }
  previewStatus = 'stopped';
  appendPreviewLog('info', 'Isolated preview server stopped.');
  return getPreviewStatus();
}

export function readExplorerFile(relativePath) {
  const previewFrontend = ensurePreviewWorkspace();
  const cleanRel = relativePath.replace(/^frontend[\\/]/, '');
  const previewTarget = path.resolve(previewFrontend, cleanRel);
  const prodTarget = path.resolve(FRONTEND_ROOT, cleanRel);

  if (!previewTarget.startsWith(previewFrontend + path.sep)) {
    const err = new Error('Invalid explorer file path');
    err.statusCode = 403;
    throw err;
  }

  const target = fs.existsSync(previewTarget) ? previewTarget : prodTarget;
  if (!fs.existsSync(target)) {
    const err = new Error('File not found');
    err.statusCode = 404;
    throw err;
  }

  return {
    path: `frontend/${cleanRel.replace(/\\/g, '/')}`,
    content: fs.readFileSync(target, 'utf8'),
    prodContent: fs.existsSync(prodTarget) ? fs.readFileSync(prodTarget, 'utf8') : '',
  };
}

export function writePreviewFile(relativePath, content) {
  const previewFrontend = ensurePreviewWorkspace();
  const cleanRel = relativePath.replace(/^frontend[\\/]/, '');
  const previewTarget = path.resolve(previewFrontend, cleanRel);

  if (!previewTarget.startsWith(previewFrontend + path.sep)) {
    const err = new Error('Invalid explorer file path');
    err.statusCode = 403;
    throw err;
  }

  fs.mkdirSync(path.dirname(previewTarget), { recursive: true });
  fs.writeFileSync(previewTarget, content, 'utf8');
  return {
    path: `frontend/${cleanRel.replace(/\\/g, '/')}`,
    savedToPreview: true,
    updatedAt: new Date().toISOString(),
  };
}

export function getPreviewChanges() {
  const previewFrontend = ensurePreviewWorkspace();
  const prevSrc = path.join(previewFrontend, 'src');
  const prodSrc = FRONTEND_SRC;

  const prevFiles = walkJsxFiles(prevSrc, prevSrc);
  const changes = [];

  for (const pf of prevFiles) {
    const prodFile = path.join(prodSrc, pf.srcRelativePath);
    const prevContent = fs.readFileSync(pf.absolutePath, 'utf8');
    const prodContent = fs.existsSync(prodFile) ? fs.readFileSync(prodFile, 'utf8') : null;

    if (prodContent === null) {
      changes.push({ path: `frontend/src/${pf.srcRelativePath}`, status: 'added', prevContent, prodContent: '' });
    } else if (prevContent !== prodContent) {
      changes.push({ path: `frontend/src/${pf.srcRelativePath}`, status: 'modified', prevContent, prodContent });
    }
  }

  return changes;
}

export function discardPreviewChange(relativePath) {
  const previewFrontend = ensurePreviewWorkspace();
  const cleanRel = relativePath.replace(/^frontend[\\/]/, '');
  const previewTarget = path.resolve(previewFrontend, cleanRel);
  const prodTarget = path.resolve(FRONTEND_ROOT, cleanRel);

  if (!previewTarget.startsWith(previewFrontend + path.sep)) {
    const err = new Error('Invalid path');
    err.statusCode = 403;
    throw err;
  }

  if (fs.existsSync(prodTarget)) {
    fs.copyFileSync(prodTarget, previewTarget);
  } else if (fs.existsSync(previewTarget)) {
    fs.unlinkSync(previewTarget);
  }
  return { discarded: `frontend/${cleanRel.replace(/\\/g, '/')}` };
}

export async function validatePreviewBuild() {
  const previewFrontend = ensurePreviewWorkspace();
  const res = await runAllowlistedCommand('npm', ['run', 'build'], {
    cwd: previewFrontend,
    timeout: 120000,
  });
  return {
    success: res.ok,
    stdout: res.stdout,
    stderr: res.stderr,
    validatedAt: new Date().toISOString(),
  };
}

export async function deployPreviewChanges() {
  const changes = getPreviewChanges();
  if (changes.length === 0) {
    return { deployedCount: 0, message: 'No modified files to deploy' };
  }

  // 1. Validate preview build first
  const buildCheck = await validatePreviewBuild();
  if (!buildCheck.success) {
    const err = new Error('Preview build validation failed. Fix compilation errors before deploying.');
    err.statusCode = 400;
    err.buildOutput = buildCheck.stderr || buildCheck.stdout;
    throw err;
  }

  // 2. Backup & copy each approved change to production frontend/src
  const deployed = [];
  for (const ch of changes) {
    const cleanRel = ch.path.replace(/^frontend[\\/]/, '');
    const prodTarget = path.resolve(FRONTEND_ROOT, cleanRel);
    const previewTarget = path.resolve(ensurePreviewWorkspace(), cleanRel);

    if (fs.existsSync(prodTarget)) {
      createFileBackup(prodTarget, 'pre-explorer-deploy');
    } else {
      fs.mkdirSync(path.dirname(prodTarget), { recursive: true });
    }
    fs.copyFileSync(previewTarget, prodTarget);
    deployed.push(ch.path);
  }

  // 3. Build production frontend
  const prodBuild = await runAllowlistedCommand('npm', ['run', 'build'], {
    cwd: FRONTEND_ROOT,
    timeout: 120000,
  });

  return {
    deployedCount: deployed.length,
    deployedFiles: deployed,
    productionBuildSuccess: prodBuild.ok,
    buildOutput: prodBuild.ok ? prodBuild.stdout : prodBuild.stderr,
  };
}

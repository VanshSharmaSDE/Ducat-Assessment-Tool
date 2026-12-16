import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useDeveloperAuth } from '../context/DeveloperAuthContext';
import { useTheme } from '../../../context/ThemeContext';
import {
  LayoutDashboard,
  Server,
  Cpu,
  FolderCode,
  ScrollText,
  AppWindow,
  Database,
  Rocket,
  ShieldCheck,
  History,
  Settings,
  Compass,
  LogOut,
  Menu,
  X,
  ChevronRight,
  ChevronLeft,
  Sun,
  Moon,
  Terminal,
} from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Overview', path: '/developer/overview', icon: LayoutDashboard },
  { label: 'App Explorer & IDE', path: '/developer/explorer', icon: Compass },
  { label: 'Server Monitor', path: '/developer/server', icon: Server },
  { label: 'Processes (PM2)', path: '/developer/processes', icon: Cpu },
  { label: 'File Manager', path: '/developer/files', icon: FolderCode },
  { label: 'Live Logs', path: '/developer/logs', icon: ScrollText },
  { label: 'Application', path: '/developer/application', icon: AppWindow },
  { label: 'Database', path: '/developer/database', icon: Database },
  { label: 'Deployments', path: '/developer/deployments', icon: Rocket },
  { label: 'Security & MFA', path: '/developer/security', icon: ShieldCheck },
  { label: 'Audit Logs', path: '/developer/audit-logs', icon: History },
  { label: 'Settings', path: '/developer/settings', icon: Settings },
];

export default function DeveloperLayout() {
  const { developer, logout } = useDeveloperAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/developer/login');
  };

  const currentNav = NAV_ITEMS.find((item) => location.pathname.startsWith(item.path)) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#f4f7fe] dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col md:flex-row">
      {/* Mobile Topbar */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#4f6bf7] text-white">
            <Terminal className="w-4 h-4" />
          </div>
          <span className="font-extrabold text-sm tracking-tight">Dev Control Center</span>
        </div>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Collapsible Sidebar */}
      <aside
        className={`fixed md:sticky top-0 h-screen z-40 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex flex-col justify-between transition-all duration-200 shadow-[2px_0_16px_rgba(0,0,0,0.02)] ${
          collapsed ? 'w-20' : 'w-64'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-[#4f6bf7] text-white shadow-md shadow-[#4f6bf7]/25 shrink-0">
                <Terminal className="w-4 h-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-extrabold tracking-tight text-slate-800 dark:text-slate-100 truncate">
                    Developer Center
                  </p>
                  <p className="text-[10px] font-semibold text-[#4f6bf7] truncate">SkillCodex Ops</p>
                </div>
              )}
            </div>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden md:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation */}
          <nav className="p-3 space-y-1 overflow-y-auto flex-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-3'} py-2.5 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-[#4f6bf7] text-white shadow-md shadow-[#4f6bf7]/25'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-[#f4f7fe] dark:hover:bg-slate-800/60'
                    }`
                  }
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </div>
                  {!collapsed && <ChevronRight className="w-3.5 h-3.5 opacity-40 shrink-0" />}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom Developer Card */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'} p-2.5 rounded-2xl bg-[#f4f7fe] dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60`}>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {developer?.email || 'Developer'}
                </p>
                <span className="inline-block mt-0.5 px-1.5 py-0.2 text-[9px] font-extrabold tracking-wider rounded bg-blue-50 dark:bg-blue-950/60 text-[#4f6bf7] border border-blue-200 dark:border-blue-800">
                  DEVELOPER
                </span>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header with Breadcrumbs & Live Indicator */}
        <header className="sticky top-0 z-20 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800 px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-400">Developer</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-bold text-slate-800 dark:text-slate-100">{currentNav.label}</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Isolated Ops Session
            </span>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-xs md:hidden"
        />
      )}
    </div>
  );
}

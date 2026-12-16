import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { DeveloperAuthProvider, useDeveloperAuth } from './context/DeveloperAuthContext';
import DeveloperLayout from './layouts/DeveloperLayout';
import DeveloperLoginPage from './pages/DeveloperLoginPage';
import DevOverviewPage from './pages/DevOverviewPage';
import DevServerPage from './pages/DevServerPage';
import DevProcessesPage from './pages/DevProcessesPage';
import DevFileManagerPage from './pages/DevFileManagerPage';
import DevLogsPage from './pages/DevLogsPage';
import DevApplicationPage from './pages/DevApplicationPage';
import DevDatabasePage from './pages/DevDatabasePage';
import DevDeploymentsPage from './pages/DevDeploymentsPage';
import DevExplorerPage from './pages/DevExplorerPage';
import DevSecurityPage from './pages/DevSecurityPage';
import DevAuditLogsPage from './pages/DevAuditLogsPage';
import DevSettingsPage from './pages/DevSettingsPage';

function RequireDeveloperAuth({ children }) {
  const { isAuthenticated, loading } = useDeveloperAuth();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f4f7fe] dark:bg-slate-950">
        <div className="w-9 h-9 border-4 border-[#4f6bf7] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/developer/login" replace />;
  }

  return children;
}

export default function DeveloperRoutes() {
  return (
    <DeveloperAuthProvider>
      <Routes>
        <Route path="login" element={<DeveloperLoginPage />} />
        <Route
          element={
            <RequireDeveloperAuth>
              <DeveloperLayout />
            </RequireDeveloperAuth>
          }
        >
          <Route index element={<Navigate to="overview" replace />} />
          <Route path="overview" element={<DevOverviewPage />} />
          <Route path="explorer" element={<DevExplorerPage />} />
          <Route path="server" element={<DevServerPage />} />
          <Route path="processes" element={<DevProcessesPage />} />
          <Route path="files" element={<DevFileManagerPage />} />
          <Route path="logs" element={<DevLogsPage />} />
          <Route path="application" element={<DevApplicationPage />} />
          <Route path="database" element={<DevDatabasePage />} />
          <Route path="deployments" element={<DevDeploymentsPage />} />
          <Route path="security" element={<DevSecurityPage />} />
          <Route path="audit-logs" element={<DevAuditLogsPage />} />
          <Route path="settings" element={<DevSettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/developer/overview" replace />} />
      </Routes>
    </DeveloperAuthProvider>
  );
}

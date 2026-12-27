import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

// Layouts
import AdminLayout from './layouts/AdminLayout';
import ExamLayout from './layouts/ExamLayout';

// Auth Page
import LoginPage from './pages/LoginPage';

// Shared / Exam Preview Pages
import CodingExamPage from './pages/CodingExamPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import DocsPage from './pages/DocsPage';

// Admin Pages
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminExamsPage from './pages/admin/AdminExamsPage';
import AdminExamWizardPage from './pages/admin/AdminExamWizardPage';
import AdminQuestionsPage from './pages/admin/AdminQuestionsPage';
import AdminQuestionEditorPage from './pages/admin/AdminQuestionEditorPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminFacultyPage from './pages/admin/AdminFacultyPage';
import AdminResultsPage from './pages/admin/AdminResultsPage';
import AdminResultDetailPage from './pages/admin/AdminResultDetailPage';
import AdminBatchesPage from './pages/admin/AdminBatchesPage';
import AdminTechnologiesPage from './pages/admin/AdminTechnologiesPage';
import AdminOrganizationsPage from './pages/admin/AdminOrganizationsPage';
import AdminMcqQuestionsPage from './pages/admin/AdminMcqQuestionsPage';
import AdminMcqQuestionEditorPage from './pages/admin/AdminMcqQuestionEditorPage';

// Root route resolver - strictly ADMIN portal
function AdminHomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f4f7fe] text-slate-800">
        <div className="w-9 h-9 border-4 border-[#4f6bf7] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to="/admin" replace />;
}

// Protected Route Guard - strictly for ADMIN role
function RequireAdminAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f4f7fe] text-slate-800">
        <div className="w-9 h-9 border-4 border-[#4f6bf7] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Public Admin Auth Route */}
      <Route path="/login" element={<LoginPage />} />

      {/* Root Landing Route */}
      <Route path="/" element={<AdminHomeRedirect />} />

      {/* Fullscreen Exam Preview Session Route (Admin only) */}
      <Route
        path="/exams/:id/take"
        element={
          <RequireAdminAuth>
            <ExamLayout />
          </RequireAdminAuth>
        }
      >
        <Route index element={<CodingExamPage />} />
      </Route>

      {/* Standalone /docs shortcut */}
      <Route path="/docs" element={<Navigate to="/admin/docs" replace />} />

      {/* Admin Portal Routes */}
      <Route
        element={
          <RequireAdminAuth>
            <AdminLayout />
          </RequireAdminAuth>
        }
        path="/admin"
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="exams" element={<AdminExamsPage />} />
        <Route path="exams/new" element={<AdminExamWizardPage />} />
        <Route path="exams/:id/edit" element={<AdminExamWizardPage />} />
        <Route path="questions" element={<AdminQuestionsPage />} />
        <Route path="questions/new" element={<AdminQuestionEditorPage />} />
        <Route path="questions/:id/edit" element={<AdminQuestionEditorPage />} />
        <Route path="mcq-questions" element={<AdminMcqQuestionsPage />} />
        <Route path="mcq-questions/new" element={<AdminMcqQuestionEditorPage />} />
        <Route path="mcq-questions/:id/edit" element={<AdminMcqQuestionEditorPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="technologies" element={<AdminTechnologiesPage />} />
        <Route path="batches" element={<AdminBatchesPage />} />
        <Route path="organizations" element={<AdminOrganizationsPage />} />
        <Route path="faculty" element={<AdminFacultyPage />} />
        <Route path="results" element={<AdminResultsPage />} />
        <Route path="results/:id" element={<AdminResultDetailPage />} />
        <Route path="docs" element={<DocsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      {/* Catch-all Fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

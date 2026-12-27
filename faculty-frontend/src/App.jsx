import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

// Layouts
import FacultyLayout from './layouts/FacultyLayout';
import ExamLayout from './layouts/ExamLayout';

// Auth Page
import LoginPage from './pages/LoginPage';

// Shared / Preview Pages
import CodingExamPage from './pages/CodingExamPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import DocsPage from './pages/DocsPage';

// Faculty Pages
import FacultyDashboardPage from './pages/faculty/FacultyDashboardPage';
import FacultyExamsPage from './pages/faculty/FacultyExamsPage';
import FacultyExamWizardPage from './pages/faculty/FacultyExamWizardPage';
import FacultyQuestionsPage from './pages/faculty/FacultyQuestionsPage';
import FacultyQuestionEditorPage from './pages/faculty/FacultyQuestionEditorPage';
import FacultyUsersPage from './pages/faculty/FacultyUsersPage';
import FacultyResultsPage from './pages/faculty/FacultyResultsPage';
import FacultyResultDetailPage from './pages/faculty/FacultyResultDetailPage';
import FacultyBatchesPage from './pages/faculty/FacultyBatchesPage';
import FacultyTechnologiesPage from './pages/faculty/FacultyTechnologiesPage';
import FacultyMcqQuestionsPage from './pages/faculty/FacultyMcqQuestionsPage';
import FacultyMcqQuestionEditorPage from './pages/faculty/FacultyMcqQuestionEditorPage';

function FacultyHomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f4f7fe] text-slate-800">
        <div className="w-9 h-9 border-4 border-[#4f6bf7] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || user.role !== 'FACULTY') {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to="/faculty" replace />;
}

function RequireFacultyAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f4f7fe] text-slate-800">
        <div className="w-9 h-9 border-4 border-[#4f6bf7] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || user.role !== 'FACULTY') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Public Auth Route */}
      <Route path="/login" element={<LoginPage />} />

      {/* Root Landing Route */}
      <Route path="/" element={<FacultyHomeRedirect />} />

      {/* Fullscreen Exam Preview Route */}
      <Route
        path="/exams/:id/take"
        element={
          <RequireFacultyAuth>
            <ExamLayout />
          </RequireFacultyAuth>
        }
      >
        <Route index element={<CodingExamPage />} />
      </Route>

      {/* Separate Documentation Route (Faculty + Student Docs) */}
      <Route
        path="/docs"
        element={
          <RequireFacultyAuth>
            <FacultyLayout />
          </RequireFacultyAuth>
        }
      >
        <Route index element={<DocsPage />} />
      </Route>

      {/* Faculty Portal Routes */}
      <Route
        element={
          <RequireFacultyAuth>
            <FacultyLayout />
          </RequireFacultyAuth>
        }
        path="/faculty"
      >
        <Route index element={<FacultyDashboardPage />} />
        <Route path="exams" element={<FacultyExamsPage />} />
        <Route path="exams/new" element={<FacultyExamWizardPage />} />
        <Route path="exams/:id/edit" element={<FacultyExamWizardPage />} />
        <Route path="questions" element={<FacultyQuestionsPage />} />
        <Route path="questions/new" element={<FacultyQuestionEditorPage />} />
        <Route path="questions/:id/edit" element={<FacultyQuestionEditorPage />} />
        <Route path="mcq-questions" element={<FacultyMcqQuestionsPage />} />
        <Route path="mcq-questions/new" element={<FacultyMcqQuestionEditorPage />} />
        <Route path="mcq-questions/:id/edit" element={<FacultyMcqQuestionEditorPage />} />
        <Route path="users" element={<FacultyUsersPage />} />
        <Route path="technologies" element={<FacultyTechnologiesPage />} />
        <Route path="batches" element={<FacultyBatchesPage />} />
        <Route path="results" element={<FacultyResultsPage />} />
        <Route path="results/:id" element={<FacultyResultDetailPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      {/* Catch-all Fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

// Layouts
import UserLayout from './layouts/UserLayout';
import ExamLayout from './layouts/ExamLayout';

// Public & Auth Pages
import LandingPage from './pages/LandingPage';
import AboutPage from './pages/AboutPage';
import LanguagesPage from './pages/LanguagesPage';
import ExamRulesPage from './pages/ExamRulesPage';
import PublicFaqPage from './pages/PublicFaqPage';
import LoginPage from './pages/LoginPage';

// Student Pages
import UserDashboard from './pages/UserDashboard';
import AvailableExamsPage from './pages/AvailableExamsPage';
import ExamInstructionPage from './pages/ExamInstructionPage';
import CodingExamPage from './pages/CodingExamPage';
import UserResultsPage from './pages/UserResultsPage';
import ResultDetailPage from './pages/ResultDetailPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import DocsPage from './pages/DocsPage';
import PracticeExamsPage from './pages/PracticeExamsPage';

function StudentHomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f4f7fe] text-slate-800">
        <div className="w-9 h-9 border-4 border-[#4f6bf7] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || user.role !== 'USER') {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to="/dashboard" replace />;
}

function RequireStudentAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f4f7fe] text-slate-800">
        <div className="w-9 h-9 border-4 border-[#4f6bf7] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || user.role !== 'USER') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Public Pages - accessible to everyone */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/languages" element={<LanguagesPage />} />
      <Route path="/rules" element={<ExamRulesPage />} />
      <Route path="/help" element={<PublicFaqPage />} />

      {/* Public Auth Route */}
      <Route path="/login" element={<LoginPage />} />

      {/* Fullscreen Exam Session Route */}
      <Route
        path="/exams/:id/take"
        element={
          <RequireStudentAuth>
            <ExamLayout />
          </RequireStudentAuth>
        }
      >
        <Route index element={<CodingExamPage />} />
      </Route>

      {/* Student Portal Routes */}
      <Route
        element={
          <RequireStudentAuth>
            <UserLayout />
          </RequireStudentAuth>
        }
      >
        <Route path="/dashboard" element={<UserDashboard />} />
        <Route path="/exams" element={<AvailableExamsPage />} />
        <Route path="/practice" element={<PracticeExamsPage />} />
        <Route path="/exams/:id/instructions" element={<ExamInstructionPage />} />
        <Route path="/results" element={<UserResultsPage />} />
        <Route path="/results/:id" element={<ResultDetailPage />} />
        <Route path="/docs" element={<DocsPage />} />
        <Route path="/faq" element={<Navigate to="/docs" replace />} />
        <Route path="/instructions-faq" element={<Navigate to="/docs" replace />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      {/* Catch-all Fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

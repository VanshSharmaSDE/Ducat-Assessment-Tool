import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

// Layouts
import UserLayout from './layouts/UserLayout';
import FacultyLayout from './layouts/FacultyLayout';
import ExamLayout from './layouts/ExamLayout';

// Auth Page
import LoginPage from './pages/LoginPage';

// Candidate Pages
import UserDashboard from './pages/UserDashboard';
import AvailableExamsPage from './pages/AvailableExamsPage';
import ExamInstructionPage from './pages/ExamInstructionPage';
import CodingExamPage from './pages/CodingExamPage';
import UserResultsPage from './pages/UserResultsPage';
import ResultDetailPage from './pages/ResultDetailPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import StudentGuideFaqPage from './pages/StudentGuideFaqPage';
import PracticeExamsPage from './pages/PracticeExamsPage';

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

// Helper to determine destination by role (Student & Faculty portal only)
export const getRoleHomeRoute = (role) => {
  if (role === 'FACULTY') {
    return '/faculty';
  }
  return '/dashboard';
};

// Root route resolver to automatically direct users based on role
function RoleHomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f4f7fe] text-slate-800">
        <div className="w-9 h-9 border-4 border-[#4f6bf7] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || user.role === 'ADMIN') {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getRoleHomeRoute(user.role)} replace />;
}

// Protected Route Guard
function RequireAuth({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f4f7fe] text-slate-800">
        <div className="w-9 h-9 border-4 border-[#4f6bf7] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || user.role === 'ADMIN') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If user role is not permitted on this route, redirect to their proper portal
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHomeRoute(user.role)} replace />;
  }

  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Public Auth Route */}
      <Route path="/login" element={<LoginPage />} />

      {/* Root Landing Route - strictly directs by authentication & role */}
      <Route path="/" element={<RoleHomeRedirect />} />

      {/* Fullscreen Exam Session Route */}
      <Route
        path="/exams/:id/take"
        element={
          <RequireAuth allowedRoles={['USER', 'FACULTY']}>
            <ExamLayout />
          </RequireAuth>
        }
      >
        <Route index element={<CodingExamPage />} />
      </Route>

      {/* Candidate Portal Routes - Strictly for USER/Student role */}
      <Route
        element={
          <RequireAuth allowedRoles={['USER']}>
            <UserLayout />
          </RequireAuth>
        }
      >
        <Route path="/dashboard" element={<UserDashboard />} />
        <Route path="/exams" element={<AvailableExamsPage />} />
        <Route path="/practice" element={<PracticeExamsPage />} />
        <Route path="/exams/:id/instructions" element={<ExamInstructionPage />} />
        <Route path="/results" element={<UserResultsPage />} />
        <Route path="/results/:id" element={<ResultDetailPage />} />
        <Route path="/faq" element={<StudentGuideFaqPage />} />
        <Route path="/instructions-faq" element={<StudentGuideFaqPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      {/* Faculty Portal Routes */}
      <Route
        element={
          <RequireAuth allowedRoles={['FACULTY']}>
            <FacultyLayout />
          </RequireAuth>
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

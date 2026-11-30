import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './contexts/AuthContext';
import { DataProvider } from './contexts/DataContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import ScrollManager from './components/layout/ScrollManager';

// Public pages
import HomePage from './pages/public/HomePage';
import FacultyDirectoryPage from './pages/public/FacultyDirectoryPage';
import FacultyProfilePage from './pages/public/FacultyProfilePage';
import StudyMaterialsPage from './pages/public/StudyMaterialsPage';

// Admin pages
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';

// Teacher pages
import TeacherLoginPage from './pages/teacher/TeacherLoginPage';
import TeacherDashboardPage from './pages/teacher/TeacherDashboardPage';
import ChangePasswordPage from './pages/teacher/ChangePasswordPage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ScrollManager />
        <AuthProvider>
          <DataProvider>
            <Routes>
              {/* Public */}
              <Route path="/" element={<HomePage />} />
              <Route path="/faculty" element={<FacultyDirectoryPage />} />
              <Route path="/faculty/:id" element={<FacultyProfilePage />} />
              <Route path="/study-materials" element={<StudyMaterialsPage />} />

              {/* Admin */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute role="admin">
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Teacher */}
              <Route path="/teacher/login" element={<TeacherLoginPage />} />
              <Route
                path="/teacher/change-password"
                element={
                  <ProtectedRoute role="teacher">
                    <ChangePasswordPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/teacher"
                element={
                  <ProtectedRoute role="teacher">
                    <TeacherDashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </DataProvider>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}

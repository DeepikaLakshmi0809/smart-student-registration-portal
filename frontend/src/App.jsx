import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import { useDemoAdmin } from './context/DemoAdminContext';
import { AcademicManagementPage, AdminDashboardPage, ApprovalsPage, ReportsPage, StudentsPage } from './pages/AdminPages';
import { ForgotPasswordPage, HomePage, LoginPage, RegisterPage, ResetPasswordPage, VerifyEmailPage } from './pages/PublicPages';
import { AttendancePage, NotificationsPage, ProfilePage, RecordsPage, RegistrationStatusPage, SettingsPage, StudentDashboardPage, TimetablePage } from './pages/StudentPages';

function HomeRedirect() {
  const { user } = useAuth();
  const { isDemoAdmin } = useDemoAdmin();
  if (isDemoAdmin) return <Navigate to="/admin/dashboard" replace />;
  return user ? <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'} replace /> : <HomePage />;
}

export default function App() {
  return <Routes>
    <Route path="/" element={<HomeRedirect />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/admin/login" element={<LoginPage admin />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/reset-password" element={<ResetPasswordPage />} />
    <Route path="/verify-email" element={<VerifyEmailPage />} />
    <Route element={<ProtectedRoute role="student" />}>
      <Route element={<AppShell />}>
        <Route path="/dashboard" element={<StudentDashboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/records" element={<RecordsPage />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/registration-status" element={<RegistrationStatusPage />} />
        <Route path="/timetable" element={<TimetablePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Route>
    <Route element={<ProtectedRoute role="admin" />}>
      <Route element={<AppShell />}>
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="/admin/students" element={<StudentsPage />} />
        <Route path="/admin/approvals" element={<ApprovalsPage />} />
        <Route path="/admin/academics" element={<AcademicManagementPage />} />
        <Route path="/admin/reports" element={<ReportsPage />} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

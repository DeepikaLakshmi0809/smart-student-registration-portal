
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useDemoAdmin } from '../context/DemoAdminContext';

export default function ProtectedRoute({ role }) {
  const { user, loading } = useAuth();
  const { isDemoAdmin } = useDemoAdmin();

  if (role === 'admin' && isDemoAdmin) return <Outlet />;
  if (role === 'student' && isDemoAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  // Wait until Firebase checks the login status
  if (loading) {
    return <div>Loading...</div>;
  }

  // Redirect if the user is not logged in
  if (!user) {
    return (
      <Navigate
        to={role === 'admin' ? '/admin/login' : '/login'}
        replace
      />
    );
  }

  if (role === 'admin') {
    return <Navigate to="/admin/login" replace />;
  }

  // Check the user's role
  if (role && user.role !== role) {
    return (
      <Navigate
        to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'}
        replace
      />
    );
  }

  return <Outlet />;
}

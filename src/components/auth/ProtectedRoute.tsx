import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import LoadingSpinner from '../ui/LoadingSpinner';

interface Props {
  children: ReactNode;
  role: 'admin' | 'teacher';
}

export default function ProtectedRoute({ children, role }: Props) {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ivory">
        <LoadingSpinner message="Verifying session…" />
      </div>
    );
  }

  if (!user) {
    const loginPath = role === 'admin' ? '/admin/login' : '/teacher/login';
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }
  if (user.role !== role) {
    return <Navigate to="/" replace />;
  }
  if (
    role === 'teacher' &&
    user.mustChangePassword &&
    location.pathname !== '/teacher/change-password'
  ) {
    return <Navigate to="/teacher/change-password" replace />;
  }
  return <>{children}</>;
}

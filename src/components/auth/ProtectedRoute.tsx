import { ReactNode, useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

interface Props {
  children: ReactNode;
  role: 'admin' | 'teacher';
}

export default function ProtectedRoute({ children, role }: Props) {
  const { user, checkSession } = useAuth();
  const location = useLocation();

  useEffect(() => { checkSession(); }, [checkSession]);

  if (!user) {
    const loginPath = role === 'admin' ? '/admin/login' : '/teacher/login';
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }
  if (user.role !== role) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

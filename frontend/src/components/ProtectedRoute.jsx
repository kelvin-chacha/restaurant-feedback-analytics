import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// role='WAITER' also allows MANAGER (manager can do everything a waiter can)
export default function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  // Force password change before accessing anything else
  if (user.must_change_password && window.location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  // Role check: MANAGER can access WAITER routes
  if (role && user.role !== role && !(role === 'WAITER' && user.role === 'MANAGER')) {
    return <Navigate to="/" replace />;
  }

  return children;
}

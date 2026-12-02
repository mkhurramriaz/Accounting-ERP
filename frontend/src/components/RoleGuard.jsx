import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectAuth, selectCurrentAdmin } from '@/redux/auth/selectors';
import PageLoader from '@/components/PageLoader';

export function isManagerRole(role) {
  return role === 'owner' || role === 'manager';
}

export default function RoleGuard({ manager = false, employee = false, children }) {
  const { isLoading, isLoggedIn } = useSelector(selectAuth);
  const user = useSelector(selectCurrentAdmin) || {};
  if (isLoading) return <PageLoader />;
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  if (manager && !isManagerRole(user.role)) return <Navigate to="/" replace />;
  if (employee && user.role !== 'employee') return <Navigate to="/" replace />;
  return children;
}

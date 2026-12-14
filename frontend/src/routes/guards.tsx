import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.tsx';
import { FullPageSpinner } from '../components/FullPageSpinner.tsx';

/** Only for signed-in users; everyone else is sent to /signin. */
export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'anonymous') return <Navigate to="/signin" replace state={{ from: location }} />;
  return <Outlet />;
}

/** Sign-in / sign-up pages are pointless once signed in. */
export function PublicOnlyRoute() {
  const { status } = useAuth();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'authenticated') return <Navigate to="/app" replace />;
  return <Outlet />;
}

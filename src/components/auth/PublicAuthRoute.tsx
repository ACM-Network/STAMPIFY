import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { getDashboardPathForRole, useAuth } from '../../contexts/AuthContext';
import { LoadingState } from '../ui/LoadingState';

interface PublicAuthRouteProps {
  children: ReactNode;
}

/**
 * Redirects already-authenticated users away from /login and /register to their role dashboard.
 */
export function PublicAuthRoute({ children }: PublicAuthRouteProps) {
  const { session, user, profile, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md">
          <LoadingState
            variant="page"
            title="Checking session"
            description="Restoring your STAMPIFY authentication state..."
          />
        </div>
      </div>
    );
  }

  if (session && user && profile) {
    return <Navigate to={getDashboardPathForRole(profile.role)} replace />;
  }

  return <>{children}</>;
}

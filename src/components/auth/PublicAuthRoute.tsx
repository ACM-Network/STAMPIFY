import type { ReactNode } from 'react';
import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { getDashboardPathForRole, useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/Button';
import { LoadingState } from '../ui/LoadingState';

interface PublicAuthRouteProps {
  children: ReactNode;
}

function resolveRoleRedirectTarget(from: unknown, rolePath: string): string {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//')) {
    return rolePath;
  }
  if (
    from === rolePath ||
    from.startsWith(`${rolePath}/`) ||
    from.startsWith(`${rolePath}?`) ||
    from.startsWith(`${rolePath}#`)
  ) {
    return from;
  }
  return rolePath;
}

/**
 * Redirects already-authenticated users away from /login and /register to their role dashboard.
 */
export function PublicAuthRoute({ children }: PublicAuthRouteProps) {
  const { session, user, profile, isLoading, profileError, refreshProfile, signOut } = useAuth();
  const location = useLocation();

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

  if (session && user) {
    if (!profile) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm">
            <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" />
            <h1 className="mt-3 text-lg font-semibold text-slate-900">
              Active session needs profile verification
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              {profileError ??
                'You have an active session, but your profile could not be verified. Retry or sign out to switch accounts.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <Button variant="primary" size="sm" onClick={() => void refreshProfile()}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Button>
            </div>
          </div>
        </div>
      );
    }

    const rolePath = getDashboardPathForRole(profile.role);
    const target = resolveRoleRedirectTarget(
      (location.state as { from?: unknown } | null)?.from,
      rolePath,
    );
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
}

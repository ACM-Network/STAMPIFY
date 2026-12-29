import type { ReactNode } from 'react';
import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { getDashboardPathForRole, useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types/database';
import { Button } from '../ui/Button';
import { LoadingState } from '../ui/LoadingState';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: ReactNode;
}

/**
 * Guards dashboard routes by requiring an active Supabase session and verified database role.
 */
export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, session, profile, isLoading, isConfigured, configError, profileError, refreshProfile, signOut } =
    useAuth();
  const location = useLocation();

  if (!isConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-8 w-8 text-rose-600" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">
            Supabase configuration missing
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {configError ?? 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.'}
          </p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md">
          <LoadingState
            variant="page"
            title="Verifying your session"
            description="Checking authentication and database role permissions..."
          />
        </div>
      </div>
    );
  }

  if (!session || !user) {
    const requestedPath = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from: requestedPath }} />;
  }

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">
            Profile verification required
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {profileError ??
              'Your account profile could not be loaded from the database. Access is withheld until verified.'}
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

  if (!allowedRoles.includes(profile.role)) {
    return <Navigate to={getDashboardPathForRole(profile.role)} replace />;
  }

  return <>{children}</>;
}

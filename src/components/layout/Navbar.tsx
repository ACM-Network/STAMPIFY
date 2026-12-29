import { useState } from 'react';
import { LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getDashboardPathForRole, useAuth } from '../../contexts/AuthContext';
import { BrandLogo } from '../ui/BrandLogo';
import { Button, buttonClasses } from '../ui/Button';

/**
 * Top navigation bar for public landing and marketing pages, adapting to auth state.
 */
export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const { user, profile, isLoading, signOut } = useAuth();

  const dashboardPath = profile ? getDashboardPathForRole(profile.role) : null;

  async function handleSignOut() {
    await signOut();
    setMobileOpen(false);
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo to="/" />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          <a
            href="/#how-it-works"
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-[#F5F7FC] hover:text-[#171923]"
          >
            How It Works
          </a>
          <a
            href="/#discover-directory"
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-[#F5F7FC] hover:text-[#171923]"
          >
            Explore Shops
          </a>
          {dashboardPath ? (
            <Link
              to={dashboardPath}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-[#2457F5] transition-colors hover:bg-[#eef2ff]"
            >
              My Dashboard
            </Link>
          ) : null}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {isLoading ? (
            <span className="text-xs font-medium text-slate-400">Checking session...</span>
          ) : user && profile && dashboardPath ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2457F5]/20 bg-[#eef2ff] px-3 py-1 text-xs font-medium text-[#1b44d1] capitalize">
                {profile.full_name || user.email} &bull; {profile.role}
              </span>
              <Link to={dashboardPath} className={buttonClasses('primary', 'sm')}>
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </Link>
              <Button variant="outline" size="sm" onClick={() => void handleSignOut()}>
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Button>
            </>
          ) : user && !profile ? (
            <Button variant="outline" size="sm" onClick={() => void handleSignOut()}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          ) : (
            <>
              <Link to="/login" className={buttonClasses('ghost', 'sm')}>
                Sign in
              </Link>
              <Link to="/register" className={buttonClasses('primary', 'sm')}>
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#171923] transition-colors hover:bg-slate-50 md:hidden"
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="border-t border-slate-200/80 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            <a
              href="/#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-[#F5F7FC]"
            >
              How It Works
            </a>
            <a
              href="/#discover-directory"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-[#F5F7FC]"
            >
              Explore Shops
            </a>
            {dashboardPath ? (
              <Link
                to={dashboardPath}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#2457F5] hover:bg-[#eef2ff]"
              >
                My Dashboard
              </Link>
            ) : null}
          </nav>

          {isLoading ? (
            <div className="mt-4 border-t border-slate-100 pt-4 text-center text-xs font-medium text-slate-400">
              Checking session...
            </div>
          ) : user && profile && dashboardPath ? (
            <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
              <p className="px-1 text-xs font-medium text-slate-500 capitalize">
                Signed in as {profile.full_name || user.email} ({profile.role})
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className={buttonClasses('primary', 'md', 'w-full')}
                >
                  Dashboard
                </Link>
                <Button
                  variant="outline"
                  size="md"
                  className="w-full"
                  onClick={() => void handleSignOut()}
                >
                  Sign out
                </Button>
              </div>
            </div>
          ) : user && !profile ? (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <Button
                variant="outline"
                size="md"
                className="w-full"
                onClick={() => void handleSignOut()}
              >
                Sign out
              </Button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className={buttonClasses('outline', 'md', 'w-full')}
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className={buttonClasses('primary', 'md', 'w-full')}
              >
                Get started
              </Link>
            </div>
          )}
        </div>
      ) : null}
    </header>
  );
}

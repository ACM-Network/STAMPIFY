import { ArrowLeft, LogOut, X } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { PORTAL_CONFIG } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types/navigation';
import { BrandLogo } from '../ui/BrandLogo';
import { Button } from '../ui/Button';

interface SidebarProps {
  role: UserRole;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Responsive dashboard navigation sidebar scoped to the user's verified role portal.
 */
export function Sidebar({ role, isOpen, onClose }: SidebarProps) {
  const portal = PORTAL_CONFIG[role];
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    onClose();
    navigate('/login');
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-5">
        <BrandLogo to="/" size="sm" />
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-slate-100 px-5 py-4">
        <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
          {portal.badgeLabel}
        </span>
        <p className="mt-2 text-sm font-semibold text-slate-900">{portal.title}</p>
        <p className="mt-0.5 text-xs text-slate-500">{portal.subtitle}</p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Dashboard navigation">
        {portal.navItems.map((item) => {
          const Icon = item.icon;

          if (item.disabled) {
            return (
              <div
                key={item.label}
                aria-disabled="true"
                className="flex cursor-not-allowed items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400"
                title="Scheduled for a future phase"
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.8} />
                  <span>{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                    {item.badge}
                  </span>
                ) : null}
              </div>
            );
          }

          return (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border border-emerald-200/70 bg-emerald-50 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                <span>{item.label}</span>
              </span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-200/80 p-4">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-slate-900">
            {profile?.full_name || 'STAMPIFY User'}
          </p>
          <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
        </div>

        <Button
          variant="outline"
          size="sm"
          className="mt-3 w-full"
          onClick={() => void handleSignOut()}
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </Button>

        <Link
          to="/"
          onClick={onClose}
          className="mt-2.5 flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to landing page
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}

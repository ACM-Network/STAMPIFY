import { ArrowLeft, LogOut, X } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { PORTAL_CONFIG } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types/navigation';
import { BrandLogo } from '../ui/BrandLogo';

interface SidebarProps {
  role: UserRole;
  isOpen: boolean;
  onClose: () => void;
  navBadges?: Record<string, string | number | undefined>;
}

/**
 * Persistent charcoal dashboard sidebar with electric cobalt active states.
 */
export function Sidebar({ role, isOpen, onClose, navBadges }: SidebarProps) {
  const portal = PORTAL_CONFIG[role];
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    onClose();
    navigate('/login');
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#171923] text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <BrandLogo to="/" size="sm" tone="dark" />
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2457F5]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#93b0ff] ring-1 ring-[#2457F5]/40">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF713D]" />
            {portal.badgeLabel}
          </span>
        </div>
        <p className="mt-2 text-sm font-semibold text-white">{portal.title}</p>
        <p className="mt-0.5 text-xs text-slate-400">{portal.subtitle}</p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Dashboard navigation">
        {portal.navItems.map((item) => {
          const Icon = item.icon;
          const dynamicBadge = navBadges?.[item.to] ?? item.badge;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#2457F5] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
                      }`}
                      strokeWidth={1.9}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {dynamicBadge !== undefined && dynamicBadge !== '' ? (
                    <span
                      className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#FF713D]/15 text-[#ff9b75]'
                      }`}
                    >
                      {dynamicBadge}
                    </span>
                  ) : null}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <Link
          to={portal.settingsTo}
          onClick={onClose}
          className="block rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 transition-colors hover:bg-white/10"
        >
          <p className="truncate text-xs font-semibold text-white">
            {profile?.full_name || 'STAMPIFY User'}
          </p>
          <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
        </Link>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-transparent px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>

        <Link
          to="/"
          onClick={onClose}
          className="mt-2 flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to landing page
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-slate-900/10 bg-[#171923] lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#171923]/60 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] bg-[#171923] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}

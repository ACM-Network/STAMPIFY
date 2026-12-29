import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, LogOut, Menu, MoreHorizontal, Settings } from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { PORTAL_CONFIG } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types/navigation';
import { Sidebar } from './Sidebar';

interface DashboardLayoutProps {
  role: UserRole;
  children: ReactNode;
  headerActions?: ReactNode;
  navBadges?: Record<string, string | number | undefined>;
}

/**
 * Shared SaaS workspace shell wrapping Customer, Merchant, and Admin portals.
 */
export function DashboardLayout({
  role,
  children,
  headerActions,
  navBadges,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, signOut } = useAuth();
  const portal = PORTAL_CONFIG[role];

  const activeNavItem =
    portal.navItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    ) ?? portal.navItems[0];

  const mobilePrimaryItems = portal.navItems.filter((item) => item.mobilePrimary).slice(0, 4);

  useEffect(() => {
    setAccountMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [accountMenuOpen]);

  async function handleSignOut() {
    setAccountMenuOpen(false);
    await signOut();
    navigate('/login');
  }

  const displayName = profile?.full_name || user?.email || portal.badgeLabel;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-[#F5F7FC] text-[#171923]">
      <Sidebar
        role={role}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        navBadges={navBadges}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#171923] hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden font-semibold text-slate-400 sm:inline">{portal.title}</span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="truncate font-semibold text-[#171923]">
                {activeNavItem?.label ?? portal.title}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {headerActions}

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pr-2.5 pl-1.5 text-xs font-medium text-[#171923] shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <span className="flex h-6.5 w-6.5 items-center justify-center rounded-lg bg-[#2457F5] text-[11px] font-bold text-white">
                  {initials || 'S'}
                </span>
                <span className="hidden max-w-[140px] truncate sm:inline">{displayName}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {accountMenuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg"
                >
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <p className="truncate text-xs font-semibold text-[#171923]">{displayName}</p>
                    <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                    <span className="mt-1.5 inline-flex items-center rounded-full bg-[#eef2ff] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#2457F5]">
                      {profile?.role ?? role}
                    </span>
                  </div>

                  <Link
                    to={portal.settingsTo}
                    role="menuitem"
                    onClick={() => setAccountMenuOpen(false)}
                    className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-[#F5F7FC] hover:text-[#171923]"
                  >
                    <Settings className="h-3.5 w-3.5 text-slate-500" />
                    Account &amp; Settings
                  </Link>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleSignOut()}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-7 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 py-1.5">
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold transition-colors ${
                    isActive ? 'text-[#2457F5]' : 'text-slate-500 hover:text-[#171923]'
                  }`
                }
              >
                <Icon className="h-4.5 w-4.5" strokeWidth={1.9} />
                <span className="truncate">{item.shortLabel ?? item.label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold text-slate-500 hover:text-[#171923]"
          >
            <MoreHorizontal className="h-4.5 w-4.5" strokeWidth={1.9} />
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

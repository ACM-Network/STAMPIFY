import { useMemo, useState } from 'react';
import { Lock, Search, ShieldCheck, Store, User, Users, X } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingState } from '../../../components/ui/LoadingState';
import type { UserRole } from '../../../types/database';
import { useAdminPortal } from './AdminPortalLayout';

type RoleFilter = 'all' | UserRole;

const ROLE_BADGE_CLASS: Record<UserRole, string> = {
  customer: 'bg-[#F5F7FC] text-slate-700 border-slate-200',
  merchant: 'bg-[#eef2ff] text-[#2457F5] border-[#2457F5]/20',
  admin: 'bg-[#171923] text-white border-[#171923]',
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

/**
 * Admin User Management view listing real registered profiles, roles, and merchant shop counts.
 */
export function AdminUsersPage() {
  const { workspace } = useAdminPortal();
  const { users, stats, isLoading } = workspace;

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      const matchesQuery =
        query.length === 0 ||
        u.full_name.toLowerCase().includes(query) ||
        u.id.toLowerCase().includes(query) ||
        u.role.toLowerCase().includes(query);
      return matchesRole && matchesQuery;
    });
  }, [roleFilter, searchQuery, users]);

  const roleTabs: Array<{ key: RoleFilter; label: string; count: number }> = [
    { key: 'all', label: 'All Users', count: stats.totalUsers },
    { key: 'customer', label: 'Customers', count: stats.customerCount },
    { key: 'merchant', label: 'Merchants', count: stats.merchantCount },
    { key: 'admin', label: 'Admins', count: stats.adminCount },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Inspect registered STAMPIFY user profiles, assigned database roles, and merchant storefronts."
        badge={`${stats.totalUsers} Users`}
      />

      {/* Server-Enforced Role Security Notice */}
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-[#2457F5]/15 bg-[#eef2ff]/70 p-3.5 text-xs leading-relaxed text-[#171923]"
      >
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#2457F5]" />
        <span>
          <strong>Database-Enforced Role Integrity:</strong> Client-side role escalation is blocked
          by <code>guard_profile_updates()</code> and column-level grants. Privileged role changes
          require direct SQL / service-role administration.
        </span>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {roleTabs.map((tab) => {
              const active = roleFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setRoleFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#2457F5] text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-[#F5F7FC] hover:text-[#171923]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search name or user ID..."
              aria-label="Search registered users"
              className="block w-full rounded-xl border border-slate-200 bg-[#F5F7FC] py-2 pr-8 pl-9 text-xs text-[#171923] placeholder:text-slate-400 focus:border-[#2457F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2457F5]/20"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {isLoading ? (
        <LoadingState variant="skeleton" title="Loading user profiles" rows={4} />
      ) : filteredUsers.length === 0 ? (
        <EmptyState
          icon={Users}
          badge="No Matches"
          title="No user profiles match the current filter"
          description="Try clearing your search or selecting another role filter."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredUsers.map((account) => (
            <article
              key={account.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef2ff] text-[#2457F5]">
                    {account.role === 'admin' ? (
                      <ShieldCheck className="h-5 w-5" />
                    ) : (
                      <User className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-[#171923]">
                      {account.full_name?.trim() || 'Unnamed User'}
                    </h3>
                    <p className="truncate font-mono text-[11px] text-slate-500">{account.id}</p>
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                    ROLE_BADGE_CLASS[account.role]
                  }`}
                >
                  {account.role}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Store className="h-3.5 w-3.5 text-slate-400" />
                  {account.ownedShopCount > 0
                    ? `${account.ownedShopCount} shop${account.ownedShopCount === 1 ? '' : 's'} (${account.activeShopCount} active)`
                    : 'No owned shops'}
                </span>
                <span>Joined {formatDate(account.created_at)}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

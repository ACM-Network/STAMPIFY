import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building2,
  CheckSquare,
  Clock,
  CreditCard,
  RefreshCw,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../../components/layout/PageHeader';
import { Button, buttonClasses } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingState } from '../../../components/ui/LoadingState';
import { StatCard } from '../../../components/ui/StatCard';
import { useAdminPortal } from './AdminPortalLayout';

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/**
 * Admin Console Overview: platform KPIs, pending alerts, shortcuts, and recent moderation summary.
 */
export function AdminOverviewPage() {
  const { workspace } = useAdminPortal();
  const { stats, logs, isLoading, error, refresh } = workspace;

  const shortcuts = [
    {
      label: 'Shop Management',
      description: `${stats.totalShops} registered shops`,
      to: '/admin/shops',
      icon: Building2,
    },
    {
      label: 'User Management',
      description: `${stats.totalUsers} verified profiles`,
      to: '/admin/users',
      icon: Users,
    },
    {
      label: 'Approvals',
      description: `${stats.pendingShops} awaiting review`,
      to: '/admin/approvals',
      icon: CheckSquare,
    },
    {
      label: 'Transactions & Audit',
      description: `${logs.length} audit logs`,
      to: '/admin/audit',
      icon: Activity,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Platform Overview"
        description="Monitor shop approvals, user growth, and platform-wide loyalty activity."
        badge="Overview"
        actions={
          <Link to="/admin/approvals" className={buttonClasses('primary', 'sm')}>
            Review Approvals
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-12 text-center shadow-xs"
        >
          <AlertCircle className="h-8 w-8 text-rose-600" />
          <h2 className="mt-3 text-base font-semibold text-[#171923]">
            Unable to load admin console
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">{error}</p>
          <Button variant="primary" size="sm" className="mt-4" onClick={() => void refresh()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </Button>
        </div>
      ) : (
        <>
          {/* Alert Banner for Pending Shops */}
          {!isLoading && stats.pendingShops > 0 ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FF713D]/35 bg-[#FF713D]/10 px-5 py-4 text-xs text-[#171923]"
            >
              <div className="flex items-center gap-3">
                <Clock className="h-4.5 w-4.5 shrink-0 text-[#d9501e]" />
                <span>
                  <strong>
                    {stats.pendingShops}{' '}
                    {stats.pendingShops === 1 ? 'shop application awaits' : 'shop applications await'}{' '}
                    review.
                  </strong>{' '}
                  Approve or reject submissions in the Approvals queue.
                </span>
              </div>
              <Link to="/admin/approvals" className={buttonClasses('accent', 'sm')}>
                Open Approvals Queue
              </Link>
            </div>
          ) : null}

          {/* KPI Cards */}
          <section aria-label="Platform admin overview metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Pending Approval"
              value={isLoading ? '—' : stats.pendingShops}
              description="Shops awaiting review"
              statusLabel={stats.pendingShops > 0 ? 'Action needed' : 'Clear'}
              icon={Clock}
              accent="orange"
              loading={isLoading}
            />
            <StatCard
              label="Active Shops"
              value={isLoading ? '—' : stats.activeShops}
              description={`${stats.totalShops} total · ${stats.suspendedShops} suspended`}
              statusLabel="Live"
              icon={Building2}
              accent="cobalt"
              loading={isLoading}
            />
            <StatCard
              label="Registered Users"
              value={isLoading ? '—' : stats.totalUsers}
              description={`${stats.merchantCount} merchants · ${stats.customerCount} customers`}
              statusLabel="Verified"
              icon={Users}
              accent="cobalt"
              loading={isLoading}
            />
            <StatCard
              label="Loyalty Cards"
              value={isLoading ? '—' : stats.totalLoyaltyCards}
              description={`Across ${stats.totalPrograms} programmes`}
              statusLabel="Active"
              icon={CreditCard}
              accent="charcoal"
              loading={isLoading}
            />
          </section>

          {/* Shortcuts */}
          <section aria-label="Admin navigation shortcuts" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition-all hover:border-[#2457F5]/40 hover:shadow-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef2ff] text-[#2457F5] transition-colors group-hover:bg-[#2457F5] group-hover:text-white">
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#171923]">{item.label}</p>
                      <p className="truncate text-xs text-slate-500">{item.description}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#2457F5]" />
                </Link>
              );
            })}
          </section>

          {/* Summaries */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#171923]">Recent Audit Activity</h2>
                  <p className="text-xs text-slate-500">Latest shop moderation status transitions</p>
                </div>
                <Link
                  to="/admin/audit"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2457F5] hover:text-[#1b44d1]"
                >
                  Full audit log
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {isLoading ? (
                <div className="mt-4">
                  <LoadingState variant="skeleton" title="Loading audit feed" rows={3} />
                </div>
              ) : logs.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    icon={Activity}
                    title="No moderation events yet"
                    description="Shop approvals and suspensions will appear here."
                  />
                </div>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {logs.slice(0, 4).map((log) => (
                    <li
                      key={log.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F5F7FC] px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#171923]">{log.shopName}</p>
                        <p className="text-[11px] text-slate-500">
                          {log.previous_status ? `${log.previous_status} → ` : ''}
                          <strong className="uppercase text-[#2457F5]">{log.new_status}</strong>
                          {log.reason ? ` • ${log.reason}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatTimestamp(log.created_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-base font-semibold text-[#171923]">Platform Breakdown</h2>
                <p className="text-xs text-slate-500">Live shop and user role distribution</p>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200/80 bg-[#F5F7FC] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Shops by Status
                  </p>
                  <dl className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Approved &amp; Active</dt>
                      <dd className="font-semibold text-[#171923] tabular-nums">{stats.activeShops}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Pending Approval</dt>
                      <dd className="font-semibold text-[#d9501e] tabular-nums">{stats.pendingShops}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Suspended / Rejected</dt>
                      <dd className="font-semibold text-rose-700 tabular-nums">{stats.suspendedShops}</dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-[#F5F7FC] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Users by Role
                  </p>
                  <dl className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Customers</dt>
                      <dd className="font-semibold text-[#171923] tabular-nums">{stats.customerCount}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Merchants</dt>
                      <dd className="font-semibold text-[#2457F5] tabular-nums">{stats.merchantCount}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Administrators</dt>
                      <dd className="font-semibold text-[#171923] tabular-nums">{stats.adminCount}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

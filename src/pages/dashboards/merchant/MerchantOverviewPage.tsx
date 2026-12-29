import {
  AlertCircle,
  ArrowRight,
  Award,
  CreditCard,
  Gift,
  RefreshCw,
  ScanLine,
  Stamp,
  Store,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../../components/layout/PageHeader';
import { PilotRulesCard } from '../../../components/merchant/PilotRulesCard';
import { ShopStatusBadge } from '../../../components/merchant/ShopStatusBadge';
import { Button, buttonClasses } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingState } from '../../../components/ui/LoadingState';
import { StatCard } from '../../../components/ui/StatCard';
import { useMerchantPortal } from './MerchantPortalLayout';

const STATUS_DISPLAY: Record<string, string> = {
  pending: 'Pending',
  active: 'Approved',
  suspended: 'Suspended',
};

function formatTime(iso: string): string {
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
 * Merchant Studio Overview: shop summary, key metrics, quick workspace shortcuts, and recent activity.
 */
export function MerchantOverviewPage() {
  const { workspace } = useMerchantPortal();
  const {
    shops,
    selectedShop,
    setSelectedShopId,
    activity,
    totalActivePrograms,
    totalEnrolledCards,
    isLoading,
    error,
    refresh,
  } = workspace;

  const shopStatusValue = selectedShop
    ? STATUS_DISPLAY[selectedShop.status] ?? selectedShop.status
    : 'Not Registered';

  const recentEvents = [
    ...activity.redemptions.map((r) => ({
      id: `redm-${r.id}`,
      title: `Reward Redeemed • ${r.discount_percent}% off 1 garment`,
      meta: `Ref ${r.redemption_reference} • ₹${r.qualifying_garment_price_inr ?? '—'} → ₹${r.final_garment_price_inr ?? '—'}`,
      date: r.redeemed_at,
      kind: 'redemption' as const,
    })),
    ...activity.transactions.map((tx) => ({
      id: `tx-${tx.id}`,
      title: `+${tx.stamps_awarded} Stamp Awarded`,
      meta: `${tx.transaction_reference} • ${tx.verification_mode}`,
      date: tx.created_at,
      kind: 'stamp' as const,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  const shortcuts = [
    {
      label: 'QR Stamp Terminal',
      description: 'Scan passes & award stamps',
      to: '/merchant/terminal',
      icon: ScanLine,
    },
    {
      label: 'Loyalty Programmes',
      description: 'Create or version programmes',
      to: '/merchant/programmes',
      icon: Award,
    },
    {
      label: 'Customers',
      description: `${totalEnrolledCards} enrolled loyalty cards`,
      to: '/merchant/customers',
      icon: Users,
    },
    {
      label: 'Reward Redemptions',
      description: '₹350 validation & history',
      to: '/merchant/redemptions',
      icon: Gift,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Merchant Overview"
        description="Monitor shop status, customer enrolment, and jump straight to your checkout terminal."
        badge="Overview"
        actions={
          <Link to="/merchant/terminal" className={buttonClasses('primary', 'sm')}>
            <ScanLine className="h-3.5 w-3.5" />
            Open QR Terminal
          </Link>
        }
      />

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-10 text-center shadow-xs"
        >
          <AlertCircle className="h-8 w-8 text-rose-600" />
          <h2 className="mt-3 text-base font-semibold text-[#171923]">
            Unable to load merchant workspace
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">{error}</p>
          <Button variant="primary" size="sm" className="mt-4" onClick={() => void refresh()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </Button>
        </div>
      ) : (
        <>
          {/* Shop Banner */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
            {isLoading ? (
              <LoadingState variant="skeleton" title="Loading shop summary" rows={1} />
            ) : selectedShop ? (
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2457F5]/15 bg-[#eef2ff] text-[#2457F5]">
                    <Store className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-bold text-[#171923]">
                        {selectedShop.shop_name}
                      </h2>
                      <ShopStatusBadge status={selectedShop.status} />
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-[#2457F5]">
                      {selectedShop.category}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {shops.length > 1 ? (
                    <select
                      aria-label="Select shop"
                      value={selectedShop.id}
                      onChange={(event) => setSelectedShopId(event.target.value)}
                      className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-[#171923] focus:border-[#2457F5] focus:outline-none"
                    >
                      {shops.map((shop) => (
                        <option key={shop.id} value={shop.id}>
                          {shop.shop_name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <Link to="/merchant/settings" className={buttonClasses('outline', 'sm')}>
                    Manage Shop
                  </Link>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={Store}
                badge="Setup Required"
                title="Register your shop to launch loyalty programmes"
                description="Submit your shop details in Shop Settings for administrator approval."
                action={
                  <Link to="/merchant/settings" className={buttonClasses('primary', 'sm')}>
                    Register Shop
                  </Link>
                }
              />
            )}
          </section>

          {/* KPI Metrics */}
          <section aria-label="Merchant overview metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Shop Status"
              value={isLoading ? '—' : shopStatusValue}
              description={selectedShop ? selectedShop.shop_name : 'No shop submitted yet'}
              statusLabel={selectedShop ? selectedShop.status : 'Setup needed'}
              icon={Store}
              accent="cobalt"
              loading={isLoading}
            />
            <StatCard
              label="Active Programmes"
              value={isLoading ? '—' : totalActivePrograms}
              description="Live loyalty offerings"
              statusLabel="Live"
              icon={Award}
              accent="cobalt"
              loading={isLoading}
            />
            <StatCard
              label="Enrolled Cards"
              value={isLoading ? '—' : totalEnrolledCards}
              description="Customer loyalty cards"
              statusLabel="Members"
              icon={CreditCard}
              accent="charcoal"
              loading={isLoading}
            />
            <StatCard
              label="QR Stamp Terminal"
              value={selectedShop?.status === 'active' ? 'Ready' : 'Pending Shop'}
              description="Camera scan & ₹350 check"
              statusLabel={selectedShop?.status === 'active' ? 'Live' : 'Locked'}
              icon={ScanLine}
              accent="orange"
            />
          </section>

          {/* Quick Shortcuts */}
          <section aria-label="Merchant quick shortcuts" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

          {/* Recent Activity + Pilot Rules */}
          <div className="grid min-w-0 gap-6 lg:grid-cols-3">
            <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4 sm:items-center">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-[#171923]">Recent Terminal Activity</h2>
                  <p className="text-xs text-slate-500">Latest stamp awards and reward redemptions</p>
                </div>
                <Link
                  to="/merchant/redemptions"
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#2457F5] hover:text-[#1b44d1]"
                >
                  View redemptions
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {isLoading ? (
                <div className="mt-4">
                  <LoadingState variant="skeleton" title="Loading activity" rows={3} />
                </div>
              ) : activity.warning ? (
                <p className="mt-4 text-xs text-amber-800">{activity.warning}</p>
              ) : recentEvents.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    icon={ScanLine}
                    title="No terminal transactions yet"
                    description="Open the QR Stamp Terminal to scan a customer pass and issue your first stamp."
                    action={
                      <Link to="/merchant/terminal" className={buttonClasses('primary', 'sm')}>
                        Open QR Terminal
                      </Link>
                    }
                  />
                </div>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {recentEvents.map((event) => (
                    <li
                      key={event.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F5F7FC] px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                            event.kind === 'redemption'
                              ? 'bg-[#FF713D]/15 text-[#d9501e]'
                              : 'bg-[#eef2ff] text-[#2457F5]'
                          }`}
                        >
                          {event.kind === 'redemption' ? (
                            <Gift className="h-3.5 w-3.5" />
                          ) : (
                            <Stamp className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#171923]">{event.title}</p>
                          <p className="truncate text-[11px] text-slate-500">{event.meta}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatTime(event.date)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div>
              <PilotRulesCard />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

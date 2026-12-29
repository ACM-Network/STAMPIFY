import {
  ArrowRight,
  Award,
  Compass,
  CreditCard,
  Gift,
  History,
  Stamp,
  Store,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../../components/layout/PageHeader';
import { buttonClasses } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingState } from '../../../components/ui/LoadingState';
import { StatCard } from '../../../components/ui/StatCard';
import { useAuth } from '../../../contexts/AuthContext';
import { useCustomerPortal } from './CustomerPortalLayout';

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

/**
 * Customer Portal Overview: summary metrics, quick navigation, card highlights, and recent activity.
 */
export function CustomerOverviewPage() {
  const { profile } = useAuth();
  const { wallet, discovery } = useCustomerPortal();

  const cardLookup = new Map(wallet.cards.map((c) => [c.id, c]));

  const recentFeed = [
    ...wallet.transactions.map((tx) => ({
      id: `tx-${tx.id}`,
      title: `${cardLookup.get(tx.loyalty_card_id)?.shop?.shop_name ?? 'Shop'} • +${tx.stamps_awarded} stamp`,
      subtitle: 'Stamp awarded',
      date: tx.created_at,
      kind: 'stamp' as const,
    })),
    ...wallet.redemptions.map((r) => ({
      id: `redm-${r.id}`,
      title: `${cardLookup.get(r.loyalty_card_id)?.shop?.shop_name ?? 'Shop'} • ${r.discount_percent}% off`,
      subtitle:
        r.final_garment_price_inr != null
          ? `Payable ₹${r.final_garment_price_inr}`
          : 'Reward redeemed',
      date: r.redeemed_at,
      kind: 'reward' as const,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 4);

  const quickActions = [
    {
      label: 'Discover Shops',
      description: 'Browse active local merchants',
      to: '/customer/discover',
      icon: Compass,
    },
    {
      label: 'My Loyalty Cards',
      description: 'Show QR pass at checkout',
      to: '/customer/cards',
      icon: CreditCard,
    },
    {
      label: 'Rewards',
      description: `${wallet.readyRewardsCount} unlocked right now`,
      to: '/customer/rewards',
      icon: Gift,
    },
    {
      label: 'Activity History',
      description: 'Stamps & redemptions ledger',
      to: '/customer/activity',
      icon: History,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome back${profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}`}
        description="Your loyalty snapshot, unlocked rewards, and quick shortcuts."
        badge="Overview"
        actions={
          <Link to="/customer/cards" className={buttonClasses('primary', 'sm')}>
            Open My QR Cards
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {/* KPI Row */}
      <section aria-label="Customer summary metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Enrolled Cards"
          value={wallet.isLoading ? '—' : wallet.cards.length}
          description="Active shop memberships"
          statusLabel="Wallet"
          icon={CreditCard}
          accent="cobalt"
          loading={wallet.isLoading}
        />
        <StatCard
          label="Active Stamps"
          value={wallet.isLoading ? '—' : wallet.totalStamps}
          description="Current stamp balance"
          statusLabel="Live"
          icon={Stamp}
          accent="cobalt"
          loading={wallet.isLoading}
        />
        <StatCard
          label="Rewards Ready"
          value={wallet.isLoading ? '—' : wallet.readyRewardsCount}
          description="Eligible for redemption"
          statusLabel={wallet.readyRewardsCount > 0 ? 'Unlocked' : 'Earning'}
          icon={Award}
          accent="orange"
          loading={wallet.isLoading}
        />
        <StatCard
          label="Participating Shops"
          value={discovery.isLoading ? '—' : discovery.shops.length}
          description={`${discovery.totalActivePrograms} active programmes`}
          statusLabel="Directory"
          icon={Store}
          accent="charcoal"
          loading={discovery.isLoading}
        />
      </section>

      {/* Quick Actions */}
      <section aria-label="Quick navigation" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map((item) => {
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

      {/* Highlights Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Card Progress Highlights */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#171923]">Card Highlights</h2>
              <p className="text-xs text-slate-500">Top stamp progress across your enrolled shops</p>
            </div>
            <Link
              to="/customer/cards"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2457F5] hover:text-[#1b44d1]"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {wallet.isLoading ? (
            <div className="mt-4">
              <LoadingState variant="skeleton" title="Loading cards" rows={2} />
            </div>
          ) : wallet.cards.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={CreditCard}
                title="No loyalty cards yet"
                description="Join a participating shop to start collecting digital stamps."
                action={
                  <Link to="/customer/discover" className={buttonClasses('primary', 'sm')}>
                    Discover Shops
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {wallet.cards.slice(0, 3).map((card) => {
                const required = card.program?.stamps_required ?? 5;
                const pct = Math.min(100, Math.round((card.current_stamps / Math.max(1, required)) * 100));
                return (
                  <div
                    key={card.id}
                    className="rounded-xl border border-slate-200/80 bg-[#F5F7FC] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#171923]">
                          {card.shop?.shop_name ?? 'Participating Shop'}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {card.program?.program_name ?? 'Loyalty Programme'}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                          card.isRewardEligible
                            ? 'bg-[#FF713D]/15 text-[#d9501e]'
                            : 'bg-white text-[#2457F5] ring-1 ring-slate-200'
                        }`}
                      >
                        {card.isRewardEligible
                          ? 'Reward Ready'
                          : `${card.current_stamps} / ${required}`}
                      </span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className={`h-full rounded-full transition-all ${
                          card.isRewardEligible ? 'bg-[#FF713D]' : 'bg-[#2457F5]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Activity Summary */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#171923]">Recent Activity</h2>
              <p className="text-xs text-slate-500">Latest stamps awarded and rewards redeemed</p>
            </div>
            <Link
              to="/customer/activity"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2457F5] hover:text-[#1b44d1]"
            >
              Full history
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {wallet.isLoading ? (
            <div className="mt-4">
              <LoadingState variant="skeleton" title="Loading activity" rows={3} />
            </div>
          ) : recentFeed.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={History}
                title="No activity recorded yet"
                description="Your stamp awards and reward redemptions will appear here after your first visit."
              />
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {recentFeed.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F5F7FC] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        item.kind === 'reward'
                          ? 'bg-[#FF713D]/15 text-[#d9501e]'
                          : 'bg-[#eef2ff] text-[#2457F5]'
                      }`}
                    >
                      {item.kind === 'reward' ? (
                        <Gift className="h-3.5 w-3.5" />
                      ) : (
                        <Stamp className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#171923]">{item.title}</p>
                      <p className="text-[11px] text-slate-500">{item.subtitle}</p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-slate-400">
                    {formatShortDate(item.date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

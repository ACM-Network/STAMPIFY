import { useMemo, useState } from 'react';
import { Award, CreditCard, Search, ShieldCheck, Users, X } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingState } from '../../../components/ui/LoadingState';
import { useMerchantPortal } from './MerchantPortalLayout';

type CardFilter = 'all' | 'reward_ready' | 'collecting';

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

/**
 * Merchant Customers view displaying real enrolled loyalty cards across the merchant's shops.
 */
export function MerchantCustomersPage() {
  const { workspace } = useMerchantPortal();
  const { shops, enrolledCards, isLoading } = workspace;

  const [searchQuery, setSearchQuery] = useState('');
  const [shopFilter, setShopFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<CardFilter>('all');

  const filteredCards = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return enrolledCards.filter((card) => {
      const matchesShop = shopFilter === 'all' || card.shopId === shopFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'reward_ready' ? card.isRewardEligible : !card.isRewardEligible);
      const matchesQuery =
        query.length === 0 ||
        card.public_card_id.toLowerCase().includes(query) ||
        card.programName.toLowerCase().includes(query) ||
        card.shopName.toLowerCase().includes(query);
      return matchesShop && matchesStatus && matchesQuery;
    });
  }, [enrolledCards, searchQuery, shopFilter, statusFilter]);

  const rewardReadyCount = useMemo(
    () => enrolledCards.filter((c) => c.isRewardEligible).length,
    [enrolledCards],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Track enrolled customer loyalty cards, stamp balances, and reward readiness."
        badge={`${enrolledCards.length} Enrolled`}
      />

      {/* Privacy Notice */}
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-[#2457F5]/15 bg-[#eef2ff]/70 p-3.5 text-xs leading-relaxed text-[#171923]"
      >
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2457F5]" />
        <span>
          <strong>Privacy-Preserving Membership View:</strong> Enrolled cards are listed by public
          card ID. Individual customer names are verified exclusively when scanning a customer&apos;s
          single-use QR pass in the terminal.
        </span>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'all', label: 'All Cards', count: enrolledCards.length },
                { key: 'reward_ready', label: 'Reward Ready', count: rewardReadyCount },
                {
                  key: 'collecting',
                  label: 'Collecting',
                  count: enrolledCards.length - rewardReadyCount,
                },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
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

          <div className="flex flex-wrap items-center gap-2.5">
            {shops.length > 1 ? (
              <select
                aria-label="Filter by shop"
                value={shopFilter}
                onChange={(event) => setShopFilter(event.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-[#171923] focus:border-[#2457F5] focus:outline-none"
              >
                <option value="all">All shops</option>
                {shops.map((shop) => (
                  <option key={shop.id} value={shop.id}>
                    {shop.shop_name}
                  </option>
                ))}
              </select>
            ) : null}

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search card ID or programme..."
                aria-label="Search enrolled cards"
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
      </div>

      {isLoading ? (
        <LoadingState variant="skeleton" title="Loading enrolled customers" rows={4} />
      ) : filteredCards.length === 0 ? (
        <EmptyState
          icon={Users}
          badge={enrolledCards.length === 0 ? 'No Members Yet' : 'No Matches'}
          title={
            enrolledCards.length === 0
              ? 'No customers have enrolled yet'
              : 'No enrolled cards match your filters'
          }
          description={
            enrolledCards.length === 0
              ? 'Once your shop is active and publishes a loyalty programme, customers joining your programme will appear here.'
              : 'Try adjusting your search or status filters.'
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredCards.map((card) => {
            const pct = Math.min(
              100,
              Math.round((card.current_stamps / Math.max(1, card.stampsRequired)) * 100),
            );
            return (
              <article
                key={card.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef2ff] text-[#2457F5]">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-mono text-sm font-bold text-[#171923]">
                        {card.public_card_id}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {card.shopName} &bull; {card.programName}
                      </p>
                    </div>
                  </div>

                  {card.isRewardEligible ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FF713D]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#d9501e]">
                      <Award className="h-3.5 w-3.5" />
                      Reward Ready
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-[#F5F7FC] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700 ring-1 ring-slate-200">
                      {card.status}
                    </span>
                  )}
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>Current stamp progress</span>
                    <span className="font-semibold text-[#171923] tabular-nums">
                      {card.current_stamps} / {card.stampsRequired}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className={`h-full rounded-full ${
                        card.isRewardEligible ? 'bg-[#FF713D]' : 'bg-[#2457F5]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  <span className="tabular-nums">
                    Lifetime stamps:{' '}
                    <strong className="text-[#171923]">{card.total_stamps_earned}</strong>
                  </span>
                  <span>Joined {formatDate(card.created_at)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

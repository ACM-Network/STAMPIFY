import { useState } from 'react';
import { Gift, History, Stamp } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingState } from '../../../components/ui/LoadingState';
import { useCustomerPortal } from './CustomerPortalLayout';

type ActivityFilter = 'all' | 'stamps' | 'redemptions';

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/**
 * Customer Activity History displaying full stamp transactions and reward redemptions.
 */
export function CustomerActivityPage() {
  const { wallet } = useCustomerPortal();
  const [filter, setFilter] = useState<ActivityFilter>('all');

  const cardLookup = new Map(wallet.cards.map((c) => [c.id, c]));

  const showStamps = filter === 'all' || filter === 'stamps';
  const showRedemptions = filter === 'all' || filter === 'redemptions';

  const hasAny = wallet.transactions.length > 0 || wallet.redemptions.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity History"
        description="Complete record of stamps earned and single-garment rewards redeemed."
        badge={`${wallet.transactions.length + wallet.redemptions.length} Records`}
      />

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'all', label: 'All Activity', count: wallet.transactions.length + wallet.redemptions.length },
            { key: 'stamps', label: 'Stamps Earned', count: wallet.transactions.length },
            { key: 'redemptions', label: 'Rewards Redeemed', count: wallet.redemptions.length },
          ] as const
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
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

      {wallet.isLoading ? (
        <LoadingState variant="skeleton" title="Loading activity ledger" rows={4} />
      ) : !hasAny ? (
        <EmptyState
          icon={History}
          badge="No Activity"
          title="No transactions or redemptions yet"
          description="Present your QR pass to a participating merchant to start earning stamps."
        />
      ) : (
        <div className="space-y-6">
          {showRedemptions && wallet.redemptions.length > 0 ? (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
              <h2 className="text-base font-semibold text-[#171923]">Reward Redemptions</h2>
              <ul className="mt-4 space-y-2.5">
                {wallet.redemptions.map((r) => {
                  const card = cardLookup.get(r.loyalty_card_id);
                  return (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FF713D]/20 bg-[#FF713D]/5 px-4 py-3 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF713D]/15 text-[#d9501e]">
                          <Gift className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#171923]">
                            {card?.shop?.shop_name ?? 'Shop'} &bull; {r.discount_percent}% off 1
                            garment (−{r.stamps_deducted} stamps)
                          </p>
                          <p className="text-[11px] text-slate-600">
                            {r.qualifying_garment_price_inr != null &&
                            r.final_garment_price_inr != null
                              ? `Garment ₹${r.qualifying_garment_price_inr} → ₹${r.final_garment_price_inr} (−₹${r.discount_amount_inr})`
                              : r.reward_description}{' '}
                            &bull; Ref: <code>{r.redemption_reference}</code>
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-500">
                        {formatTimestamp(r.redeemed_at)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {showStamps && wallet.transactions.length > 0 ? (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
              <h2 className="text-base font-semibold text-[#171923]">Stamp Transactions</h2>
              <ul className="mt-4 space-y-2.5">
                {wallet.transactions.map((tx) => {
                  const card = cardLookup.get(tx.loyalty_card_id);
                  return (
                    <li
                      key={tx.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F5F7FC] px-4 py-3 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] text-[#2457F5]">
                          <Stamp className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#171923]">
                            {card?.shop?.shop_name ?? 'Shop'} &bull; +{tx.stamps_awarded}{' '}
                            {tx.stamps_awarded === 1 ? 'stamp' : 'stamps'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {tx.verification_mode === 'merchant_demo_unverified'
                              ? 'Merchant-authorized demo verification'
                              : tx.verification_mode}{' '}
                            &bull; Ref: <code>{tx.transaction_reference}</code>
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-500">
                        {formatTimestamp(tx.created_at)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

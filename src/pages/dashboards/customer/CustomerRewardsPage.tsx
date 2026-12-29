import { useState } from 'react';
import { Award, CheckCircle2, Gift, QrCode, Stamp, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { QrPassModal } from '../../../components/customer/QrPassModal';
import { PageHeader } from '../../../components/layout/PageHeader';
import { Button, buttonClasses } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingState } from '../../../components/ui/LoadingState';
import type { CustomerCardItem } from '../../../services/customerLoyalty';
import type { QrTokenPurpose } from '../../../types/database';
import { useCustomerPortal } from './CustomerPortalLayout';

/**
 * Customer Rewards page presenting unlocked rewards, in-progress milestones, and redemption status.
 */
export function CustomerRewardsPage() {
  const { wallet } = useCustomerPortal();
  const [qrState, setQrState] = useState<{
    card: CustomerCardItem;
    purpose: QrTokenPurpose;
  } | null>(null);

  const unlockedCards = wallet.cards.filter((c) => c.isRewardEligible);
  const inProgressCards = wallet.cards.filter((c) => !c.isRewardEligible);
  const cardLookup = new Map(wallet.cards.map((c) => [c.id, c]));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Rewards"
        description="Redeem unlocked loyalty perks at checkout using a single-use redemption QR code."
        badge={`${unlockedCards.length} Ready`}
        actions={
          <Link to="/customer/activity" className={buttonClasses('outline', 'sm')}>
            Redemption History
          </Link>
        }
      />

      {wallet.isLoading ? (
        <LoadingState variant="skeleton" title="Checking unlocked rewards" rows={3} />
      ) : wallet.cards.length === 0 ? (
        <EmptyState
          icon={Gift}
          badge="No Rewards Yet"
          title="Join a shop to start earning rewards"
          description="Collect stamps at participating local shops to unlock verified rewards."
          action={
            <Link to="/customer/discover" className={buttonClasses('primary', 'sm')}>
              Discover Shops
            </Link>
          }
        />
      ) : (
        <>
          {/* Unlocked Rewards */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#171923]">
                Unlocked &amp; Ready to Redeem
              </h2>
              <span className="rounded-full bg-[#FF713D]/15 px-2.5 py-0.5 text-xs font-semibold text-[#d9501e] tabular-nums">
                {unlockedCards.length} available
              </span>
            </div>

            {unlockedCards.length === 0 ? (
              <EmptyState
                icon={Award}
                title="No rewards unlocked yet"
                description="Keep collecting stamps on your active cards below to unlock your next reward."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {unlockedCards.map((card) => (
                  <article
                    key={card.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#FF713D]/35 bg-white p-5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF713D]/15 text-[#d9501e]">
                            <Gift className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="text-base font-semibold text-[#171923]">
                              {card.program?.reward_title ?? 'Unlocked Reward'}
                            </h3>
                            <p className="text-xs text-slate-500">
                              {card.shop?.shop_name ?? 'Shop'} &bull; {card.program?.program_name}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FF713D] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          <CheckCircle2 className="h-3 w-3" />
                          Ready
                        </span>
                      </div>

                      {card.program?.reward_description ? (
                        <p className="mt-3 rounded-xl border border-slate-200/80 bg-[#F5F7FC] p-3 text-xs leading-relaxed text-slate-600">
                          {card.program.reward_description}
                        </p>
                      ) : null}

                      <p className="mt-3 text-xs font-medium text-slate-600 tabular-nums">
                        Balance: <strong className="text-[#171923]">{card.current_stamps}</strong> /{' '}
                        {card.program?.stamps_required ?? 5} stamps
                      </p>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <Button
                        variant="accent"
                        size="sm"
                        className="w-full"
                        onClick={() => setQrState({ card, purpose: 'reward_redeem' })}
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        Generate Redeem QR
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* In-Progress Rewards */}
          {inProgressCards.length > 0 ? (
            <section className="space-y-4">
              <h2 className="text-base font-semibold text-[#171923]">In Progress</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {inProgressCards.map((card) => {
                  const required = card.program?.stamps_required ?? 5;
                  const remaining = Math.max(0, required - card.current_stamps);
                  const pct = Math.min(100, Math.round((card.current_stamps / Math.max(1, required)) * 100));

                  return (
                    <article
                      key={card.id}
                      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef2ff] text-[#2457F5]">
                            <Store className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-semibold text-[#171923]">
                              {card.program?.reward_title ?? 'Reward Milestone'}
                            </h3>
                            <p className="truncate text-xs text-slate-500">
                              {card.shop?.shop_name ?? 'Shop'}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#F5F7FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#2457F5] tabular-nums">
                          {remaining} more {remaining === 1 ? 'stamp' : 'stamps'}
                        </span>
                      </div>

                      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                        <div
                          className="h-full rounded-full bg-[#2457F5]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                        <span className="tabular-nums">
                          {card.current_stamps} of {required} stamps collected
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setQrState({ card, purpose: 'stamp_earn' })}
                        >
                          <Stamp className="h-3.5 w-3.5" />
                          Stamp QR
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Past Redemptions Status */}
          {wallet.redemptions.length > 0 ? (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
              <h2 className="text-base font-semibold text-[#171923]">Redeemed Rewards</h2>
              <div className="mt-4 space-y-2.5">
                {wallet.redemptions.slice(0, 5).map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F5F7FC] px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#171923]">
                        {cardLookup.get(r.loyalty_card_id)?.shop?.shop_name ?? 'Shop'} &bull;{' '}
                        {r.discount_percent}% off 1 garment
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Ref: <code>{r.redemption_reference}</code>
                        {r.final_garment_price_inr != null
                          ? ` • Garment ₹${r.qualifying_garment_price_inr} → ₹${r.final_garment_price_inr}`
                          : ''}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-emerald-700 ring-1 ring-emerald-200">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}

      <QrPassModal
        card={qrState?.card ?? null}
        initialPurpose={qrState?.purpose ?? 'reward_redeem'}
        onClose={() => setQrState(null)}
        onTokenLifecycleChange={() => void wallet.refresh()}
      />
    </div>
  );
}

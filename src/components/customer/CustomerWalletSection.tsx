import { useState } from 'react';
import {
  AlertCircle,
  Award,
  CreditCard,
  Gift,
  QrCode,
  RefreshCw,
  Stamp,
  Store,
} from 'lucide-react';
import type { UseCustomerWalletResult } from '../../hooks/useCustomerWallet';
import type { CustomerCardItem } from '../../services/customerLoyalty';
import type { QrTokenPurpose } from '../../types/database';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { LoadingState } from '../ui/LoadingState';
import { QrPassModal } from './QrPassModal';

interface CustomerWalletSectionProps {
  wallet: UseCustomerWalletResult;
}

function formatDate(iso: string): string {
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
 * Displays the authenticated customer's loyalty cards, stamp grids, reward eligibility,
 * recent activity, and single-use QR pass trigger.
 */
export function CustomerWalletSection({ wallet }: CustomerWalletSectionProps) {
  const [qrState, setQrState] = useState<{
    card: CustomerCardItem;
    purpose: QrTokenPurpose;
  } | null>(null);

  const { cards, transactions, redemptions, isLoading, error, ledgerWarning, refresh } = wallet;

  const cardLookup = new Map(cards.map((c) => [c.id, c]));

  return (
    <section id="my-cards" aria-label="My digital loyalty cards" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            My Digital Loyalty Cards
          </h2>
          <p className="text-xs text-slate-500">
            Track stamp progress per shop and generate a single-use QR pass at checkout.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void refresh()}
          disabled={isLoading}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh wallet
        </Button>
      </div>

      {ledgerWarning ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{ledgerWarning}</span>
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid gap-5 md:grid-cols-2">
          <LoadingState variant="skeleton" title="Loading loyalty cards" rows={2} />
          <LoadingState variant="skeleton" title="Loading stamp progress" rows={2} />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-10 text-center shadow-xs"
        >
          <AlertCircle className="h-7 w-7 text-rose-600" />
          <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
            Unable to load loyalty wallet
          </h3>
          <p className="mt-1 text-xs text-slate-500">{error}</p>
          <Button variant="primary" size="sm" className="mt-4" onClick={() => void refresh()}>
            Try again
          </Button>
        </div>
      ) : cards.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          badge="No Cards Yet"
          title="Join a shop programme below to get your first card"
          description="Select any participating shop below and click Join Programme to receive your digital loyalty card."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {cards.map((card) => {
            const required = card.program?.stamps_required ?? 5;
            const filledCount = Math.min(card.current_stamps, required);
            const slots = Math.min(required, 10);

            return (
              <article
                key={card.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
                        <Store className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-slate-900">
                          {card.shop?.shop_name ?? 'Participating Shop'}
                        </h3>
                        <p className="truncate text-xs text-slate-500">
                          {card.program?.program_name ?? 'Loyalty Programme'}
                        </p>
                      </div>
                    </div>

                    {card.isRewardEligible ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <Award className="h-3.5 w-3.5" />
                        Reward Ready
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                        {card.current_stamps} / {required} stamps
                      </span>
                    )}
                  </div>

                  {/* Stamp Grid */}
                  <div className="mt-4 grid grid-cols-5 gap-2">
                    {Array.from({ length: slots }).map((_, idx) => {
                      const stamped = idx < filledCount;
                      return (
                        <div
                          key={idx}
                          className={`flex h-11 items-center justify-center rounded-xl border text-xs font-semibold ${
                            stamped
                              ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                              : 'border-dashed border-slate-200 bg-slate-50 text-slate-400'
                          }`}
                        >
                          {stamped ? <Stamp className="h-4 w-4" /> : idx + 1}
                        </div>
                      );
                    })}
                  </div>

                  {card.program ? (
                    <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs">
                      <p className="flex items-center gap-1.5 font-semibold text-emerald-900">
                        <Gift className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        {card.program.reward_title}
                      </p>
                      {card.program.reward_description ? (
                        <p className="mt-1 text-[11px] leading-relaxed text-emerald-800">
                          {card.program.reward_description}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={() => setQrState({ card, purpose: 'stamp_earn' })}
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    Show Stamp QR
                  </Button>
                  <Button
                    variant={card.isRewardEligible ? 'secondary' : 'outline'}
                    size="sm"
                    className="flex-1"
                    disabled={!card.isRewardEligible}
                    onClick={() => setQrState({ card, purpose: 'reward_redeem' })}
                    title={
                      card.isRewardEligible
                        ? 'Generate single-use reward redemption QR'
                        : `Collect ${Math.max(0, required - card.current_stamps)} more stamp(s) to unlock`
                    }
                  >
                    <Gift className="h-3.5 w-3.5" />
                    Redeem QR
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Recent Customer Ledger Activity */}
      {!isLoading && (transactions.length > 0 || redemptions.length > 0) ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {transactions.length > 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">Recent Stamps Earned</h3>
              <ul className="mt-3 space-y-2.5">
                {transactions.slice(0, 5).map((tx) => {
                  const card = cardLookup.get(tx.loyalty_card_id);
                  return (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {card?.shop?.shop_name ?? 'Shop'} &bull; +{tx.stamps_awarded}{' '}
                          {tx.stamps_awarded === 1 ? 'stamp' : 'stamps'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {tx.verification_mode === 'merchant_demo_unverified'
                            ? 'Merchant-authorized demo verification'
                            : tx.verification_mode}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatDate(tx.created_at)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {redemptions.length > 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">Reward Redemptions</h3>
              <ul className="mt-3 space-y-2.5">
                {redemptions.slice(0, 5).map((redemption) => {
                  const card = cardLookup.get(redemption.loyalty_card_id);
                  return (
                    <li
                      key={redemption.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/40 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {card?.shop?.shop_name ?? 'Shop'} &bull; {redemption.discount_percent}%
                          off 1 garment
                        </p>
                        <p className="text-[11px] text-emerald-800">
                          {redemption.qualifying_garment_price_inr != null &&
                          redemption.final_garment_price_inr != null
                            ? `Garment ₹${redemption.qualifying_garment_price_inr} → ₹${redemption.final_garment_price_inr} (−₹${redemption.discount_amount_inr})`
                            : redemption.reward_description}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatDate(redemption.redeemed_at)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      <QrPassModal
        card={qrState?.card ?? null}
        initialPurpose={qrState?.purpose ?? 'stamp_earn'}
        onClose={() => setQrState(null)}
        onTokenLifecycleChange={() => void refresh()}
      />
    </section>
  );
}

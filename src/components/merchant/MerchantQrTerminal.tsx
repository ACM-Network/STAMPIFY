import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Gift,
  Info,
  Loader2,
  QrCode,
  RefreshCw,
  ScanLine,
  Stamp,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  awardMerchantDemoStamp,
  fetchMerchantRecentActivity,
  generateIdempotencyReference,
  inspectCustomerQrToken,
  redeemMerchantReward,
  type MerchantActivityData,
} from '../../services/merchantTerminal';
import type {
  AwardStampsDemoResult,
  InspectCardQrTokenResult,
  RedeemRewardResult,
} from '../../types/database';
import { Button } from '../ui/Button';
import { MerchantQrScanner } from './MerchantQrScanner';

interface MerchantQrTerminalProps {
  onTransactionCompleted: () => Promise<void>;
}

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
 * Merchant Stamp & Reward Redemption Terminal:
 * 1. Scans/verifies customer's single-use QR token via `inspect_card_qr_token`.
 * 2. Awards 1 stamp per completed & paid garment via `award_stamps_merchant_demo`.
 * 3. Redeems 50% off ONE qualifying garment (min ₹350) via `redeem_reward`.
 */
export function MerchantQrTerminal({ onTransactionCompleted }: MerchantQrTerminalProps) {
  const { user } = useAuth();

  const [tokenInput, setTokenInput] = useState('');
  const [verifiedCard, setVerifiedCard] = useState<InspectCardQrTokenResult | null>(null);
  const [activeToken, setActiveToken] = useState<string>('');
  const [inspecting, setInspecting] = useState(false);

  // Stamp issuance state
  const [stampConfirmed, setStampConfirmed] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    generateIdempotencyReference('STMP'),
  );

  // Reward redemption state
  const [garmentPriceInput, setGarmentPriceInput] = useState('350');
  const [singleGarmentConfirmed, setSingleGarmentConfirmed] = useState(false);
  const [redemptionReference, setRedemptionReference] = useState(() =>
    generateIdempotencyReference('REDM'),
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [stampSuccess, setStampSuccess] = useState<AwardStampsDemoResult | null>(null);
  const [redemptionSuccess, setRedemptionSuccess] = useState<RedeemRewardResult | null>(null);

  const [activity, setActivity] = useState<MerchantActivityData>({
    transactions: [],
    redemptions: [],
    warning: null,
  });

  const loadActivity = useCallback(async () => {
    if (!user) return;
    const data = await fetchMerchantRecentActivity(user.id);
    setActivity(data);
  }, [user]);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  async function verifyToken(rawToken: string) {
    const cleaned = rawToken.trim();
    setErrorMessage(null);
    setStampSuccess(null);
    setRedemptionSuccess(null);
    setVerifiedCard(null);
    setStampConfirmed(false);
    setSingleGarmentConfirmed(false);

    if (cleaned.length < 16) {
      setErrorMessage('Please scan or paste a valid STAMPIFY QR token.');
      return;
    }

    setInspecting(true);
    try {
      const inspected = await inspectCustomerQrToken(cleaned);
      setVerifiedCard(inspected);
      setActiveToken(cleaned);
      setTokenInput(cleaned);
      if (inspected.purpose === 'stamp_earn') {
        setIdempotencyKey(generateIdempotencyReference('STMP'));
      } else {
        setRedemptionReference(generateIdempotencyReference('REDM'));
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'QR token verification failed.');
    } finally {
      setInspecting(false);
    }
  }

  function resetTerminal() {
    setTokenInput('');
    setActiveToken('');
    setVerifiedCard(null);
    setStampConfirmed(false);
    setSingleGarmentConfirmed(false);
    setErrorMessage(null);
  }

  async function handleAwardStamp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verifiedCard || !activeToken) return;

    setErrorMessage(null);
    setStampSuccess(null);

    if (!stampConfirmed) {
      setErrorMessage(
        'Confirm that stitching is completed and payment is confirmed for 1 individual garment.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await awardMerchantDemoStamp({
        qrToken: activeToken,
        idempotencyKey,
      });
      setStampSuccess(result);
      setVerifiedCard(null);
      setTokenInput('');
      setActiveToken('');
      setIdempotencyKey(generateIdempotencyReference('STMP'));
      await Promise.all([onTransactionCompleted(), loadActivity()]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to award stamp.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRedeemReward(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verifiedCard || !activeToken) return;

    setErrorMessage(null);
    setRedemptionSuccess(null);

    const parsedPrice = Number(garmentPriceInput);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 350) {
      setErrorMessage('Minimum regular stitching price of ₹350 is required to redeem this reward.');
      return;
    }

    if (!singleGarmentConfirmed) {
      setErrorMessage('Confirm that the 50% discount applies to ONE qualifying garment only.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await redeemMerchantReward({
        qrToken: activeToken,
        redemptionReference,
        qualifyingGarmentPriceInr: Number(parsedPrice.toFixed(2)),
      });
      setRedemptionSuccess(result);
      setVerifiedCard(null);
      setTokenInput('');
      setActiveToken('');
      setRedemptionReference(generateIdempotencyReference('REDM'));
      await Promise.all([onTransactionCompleted(), loadActivity()]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to redeem reward.');
    } finally {
      setSubmitting(false);
    }
  }

  const parsedPreviewPrice = Number(garmentPriceInput);
  const priceMeetsMinimum = Number.isFinite(parsedPreviewPrice) && parsedPreviewPrice >= 350;
  const previewDiscount = priceMeetsMinimum ? Number((parsedPreviewPrice * 0.5).toFixed(2)) : 0;
  const previewFinalPrice = priceMeetsMinimum
    ? Number((parsedPreviewPrice - previewDiscount).toFixed(2))
    : 0;

  return (
    <section
      id="merchant-qr-terminal"
      aria-label="Merchant QR stamp and redemption terminal"
      className="space-y-5"
    >
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
              <ScanLine className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                QR Stamp &amp; Redemption Terminal
              </h2>
              <p className="text-xs text-slate-500">
                Scan a customer&apos;s single-use QR pass to award 1 garment stamp or redeem a
                reward.
              </p>
            </div>
          </div>
        </div>

        {/* Explicit Demo Verification Boundary Notice */}
        <div
          role="note"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-950"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            <strong>Merchant-Authorized Demo Verification:</strong> Stamps issued here are recorded
            as <code>merchant_demo_unverified</code> (not automated POS or payment-gateway proof).
          </span>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {stampSuccess ? (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-950"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold">
                  1 Stamp Awarded (Merchant-Authorized Demo Verification)
                </p>
                <p className="mt-1 text-emerald-800">
                  Card progress: <strong>{stampSuccess.current_stamps}</strong> /{' '}
                  {stampSuccess.stamps_required} stamps
                  {stampSuccess.reward_available ? ' — Reward unlocked!' : ''}
                </p>
                <p className="mt-0.5 text-[11px] text-emerald-700">
                  Mode: <code>{stampSuccess.verification_mode}</code>
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {redemptionSuccess ? (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-950"
          >
            <div className="flex items-start gap-2.5">
              <Gift className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold">
                  Reward Redeemed ({redemptionSuccess.discount_percent}% off 1 qualifying garment)
                </p>
                <p className="mt-1 text-emerald-800">
                  Regular price: ₹{redemptionSuccess.qualifying_garment_price_inr} &bull; Discount:
                  −₹{redemptionSuccess.discount_amount_inr} &bull;{' '}
                  <strong>Payable: ₹{redemptionSuccess.final_garment_price_inr}</strong>
                </p>
                <p className="mt-0.5 text-[11px] text-emerald-700">
                  Stamps deducted: {redemptionSuccess.stamps_deducted} &bull; Remaining:{' '}
                  {redemptionSuccess.remaining_stamps} &bull; Garments discounted:{' '}
                  {redemptionSuccess.applied_garment_count}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {/* Camera Scanner + Manual Token Verification */}
        <div className="mt-5 space-y-4">
          <MerchantQrScanner
            onDecodedToken={(token) => void verifyToken(token)}
            disabled={inspecting || submitting}
          />

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void verifyToken(tokenInput);
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="text"
              value={tokenInput}
              onChange={(event) => setTokenInput(event.target.value)}
              placeholder="Or paste scanned STMPQ-... QR token"
              aria-label="Customer single-use QR token"
              disabled={inspecting || submitting}
              className="block flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={inspecting || submitting || !tokenInput.trim()}
            >
              {inspecting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <QrCode className="h-3.5 w-3.5" />
                  Verify Token
                </>
              )}
            </Button>
          </form>
        </div>

        {/* Verified Customer Card & Action Panel */}
        {verifiedCard ? (
          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/30 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3 border-b border-emerald-100 pb-3">
              <div>
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {verifiedCard.purpose === 'stamp_earn'
                    ? 'Verified Stamp QR'
                    : 'Verified Reward Redemption QR'}
                </span>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-900">
                  {verifiedCard.customer_name} &bull; {verifiedCard.program_name}
                </h3>
                <p className="text-xs text-slate-600">
                  {verifiedCard.shop_name} &bull; Progress:{' '}
                  <strong className="tabular-nums">
                    {verifiedCard.current_stamps} / {verifiedCard.stamps_required}
                  </strong>{' '}
                  stamps
                </p>
              </div>
              <button
                type="button"
                onClick={resetTerminal}
                className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-600"
                aria-label="Clear verified token"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {verifiedCard.purpose === 'stamp_earn' ? (
              <form onSubmit={(event) => void handleAwardStamp(event)} className="mt-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="stamp-idempotency"
                    className="block text-[11px] font-medium text-slate-600"
                  >
                    Idempotency Reference (prevents duplicate submission)
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      id="stamp-idempotency"
                      type="text"
                      value={idempotencyKey}
                      onChange={(event) => setIdempotencyKey(event.target.value)}
                      className="block flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setIdempotencyKey(generateIdempotencyReference('STMP'))}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <label className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-white p-3 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={stampConfirmed}
                    onChange={(event) => setStampConfirmed(event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  />
                  <span>
                    I confirm stitching is completed and payment is confirmed for{' '}
                    <strong>1 individual garment</strong>.
                  </span>
                </label>

                <Button type="submit" disabled={submitting} className="w-full" size="md">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Awarding stamp...
                    </>
                  ) : (
                    <>
                      <Stamp className="h-4 w-4" />
                      Award 1 Stamp (Demo Verified)
                    </>
                  )}
                </Button>
              </form>
            ) : (
              <form
                onSubmit={(event) => void handleRedeemReward(event)}
                className="mt-4 space-y-3.5"
              >
                <div className="rounded-xl border border-emerald-200/80 bg-white p-3 text-xs">
                  <p className="font-semibold text-emerald-900">
                    {verifiedCard.reward_title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Minimum regular stitching price: ₹350. Discount applies to ONE qualifying
                    garment only, never the entire bill.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="qualifying-garment-price"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Regular stitching price of 1 qualifying garment (₹){' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="qualifying-garment-price"
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={garmentPriceInput}
                    onChange={(event) => setGarmentPriceInput(event.target.value)}
                    className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                  {priceMeetsMinimum ? (
                    <p className="mt-1.5 text-xs font-medium text-emerald-800">
                      50% off 1 garment: −₹{previewDiscount} &rarr;{' '}
                      <strong>Garment total: ₹{previewFinalPrice}</strong>
                    </p>
                  ) : (
                    <p className="mt-1.5 text-xs font-medium text-rose-700">
                      Does not qualify: minimum regular stitching price is ₹350.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="redemption-reference"
                    className="block text-[11px] font-medium text-slate-600"
                  >
                    Mandatory Redemption Reference
                  </label>
                  <input
                    id="redemption-reference"
                    type="text"
                    required
                    value={redemptionReference}
                    onChange={(event) => setRedemptionReference(event.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
                  />
                </div>

                <label className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-white p-3 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={singleGarmentConfirmed}
                    onChange={(event) => setSingleGarmentConfirmed(event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  />
                  <span>
                    Confirm 50% discount applies to <strong>ONE qualifying garment only</strong> (not
                    the entire bill).
                  </span>
                </label>

                <Button type="submit" disabled={submitting} className="w-full" size="md">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Redeeming reward...
                    </>
                  ) : (
                    <>
                      <Gift className="h-4 w-4" />
                      Redeem 50% Single-Garment Reward
                    </>
                  )}
                </Button>
              </form>
            )}
          </div>
        ) : null}
      </div>

      {/* Recent Merchant Activity Feed */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900">Recent Terminal Activity</h3>
          <Button variant="ghost" size="sm" onClick={() => void loadActivity()}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>

        {activity.warning ? (
          <p className="mt-3 text-xs text-amber-800">{activity.warning}</p>
        ) : activity.transactions.length === 0 && activity.redemptions.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No stamps issued or rewards redeemed yet.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5 text-xs">
            {activity.redemptions.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50/40 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-emerald-900">
                    Reward Redeemed &bull; 50% off 1 garment
                  </p>
                  <p className="text-[11px] text-emerald-800">
                    ₹{r.qualifying_garment_price_inr ?? '—'} &rarr; ₹
                    {r.final_garment_price_inr ?? '—'} ({r.redemption_reference})
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">
                  {formatTime(r.redeemed_at)}
                </span>
              </div>
            ))}

            {activity.transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">
                    +{tx.stamps_awarded} Stamp Awarded
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {tx.transaction_reference} &bull; {tx.verification_mode}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">
                  {formatTime(tx.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Clock,
  Gift,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Stamp,
  X,
} from 'lucide-react';
import { issueSingleUseQrToken, type CustomerCardItem } from '../../services/customerLoyalty';
import type { IssueCardQrTokenResult, QrTokenPurpose } from '../../types/database';
import { Button } from '../ui/Button';

interface QrPassModalProps {
  card: CustomerCardItem | null;
  initialPurpose: QrTokenPurpose;
  onClose: () => void;
  onTokenLifecycleChange?: () => void;
}

function formatCountdown(secondsLeft: number): string {
  const safe = Math.max(0, secondsLeft);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Generates and displays a short-lived, single-use server-issued QR token.
 * Permanent card IDs are never encoded as authorization credentials.
 */
export function QrPassModal({
  card,
  initialPurpose,
  onClose,
  onTokenLifecycleChange,
}: QrPassModalProps) {
  const [purpose, setPurpose] = useState<QrTokenPurpose>(initialPurpose);
  const [tokenData, setTokenData] = useState<IssueCardQrTokenResult | null>(null);
  const [qrImageUrl, setQrImageUrl] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateToken = useCallback(
    async (targetCardId: string, targetPurpose: QrTokenPurpose) => {
      setLoading(true);
      setError(null);
      setTokenData(null);
      setQrImageUrl(null);

      try {
        const issued = await issueSingleUseQrToken(targetCardId, targetPurpose, 120);
        const dataUrl = await QRCode.toDataURL(issued.qr_token, {
          width: 260,
          margin: 2,
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        });
        setTokenData(issued);
        setQrImageUrl(dataUrl);
        const diff = Math.max(
          0,
          Math.floor((new Date(issued.expires_at).getTime() - Date.now()) / 1000),
        );
        setSecondsLeft(diff);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to generate QR token.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    setPurpose(initialPurpose);
  }, [initialPurpose, card?.id]);

  useEffect(() => {
    if (!card) {
      setTokenData(null);
      setQrImageUrl(null);
      setError(null);
      return;
    }
    void generateToken(card.id, purpose);
  }, [card, generateToken, purpose]);

  useEffect(() => {
    if (!tokenData) return;

    const timer = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(tokenData.expires_at).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [tokenData]);

  useEffect(() => {
    if (!card) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onTokenLifecycleChange?.();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [card, onClose, onTokenLifecycleChange]);

  if (!card) return null;

  const isExpired = Boolean(tokenData) && secondsLeft <= 0;
  const shopName = card.shop?.shop_name ?? 'Participating Shop';
  const programName = card.program?.program_name ?? 'Loyalty Programme';

  function handleClose() {
    onTokenLifecycleChange?.();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-pass-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
        onClick={handleClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
              <QrCode className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 id="qr-pass-title" className="truncate text-base font-semibold text-slate-900">
                {shopName}
              </h2>
              <p className="truncate text-xs text-slate-500">
                {programName} &bull; {card.current_stamps}/
                {card.program?.stamps_required ?? '—'} stamps
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close QR pass"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          {/* Purpose Switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPurpose('stamp_earn')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                purpose === 'stamp_earn'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Stamp className="h-3.5 w-3.5" />
              Collect Stamp
            </button>
            <button
              type="button"
              disabled={!card.isRewardEligible}
              onClick={() => setPurpose('reward_redeem')}
              title={
                card.isRewardEligible
                  ? 'Generate single-use reward redemption QR'
                  : 'Collect enough stamps to unlock reward redemption'
              }
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                purpose === 'reward_redeem'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Gift className="h-3.5 w-3.5" />
              Redeem Reward
            </button>
          </div>

          {/* QR Body */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 text-center">
            {loading ? (
              <div className="flex h-60 flex-col items-center justify-center">
                <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
                <p className="mt-3 text-xs font-medium text-slate-600">
                  Issuing single-use QR token...
                </p>
              </div>
            ) : error ? (
              <div className="flex h-60 flex-col items-center justify-center">
                <AlertCircle className="h-8 w-8 text-rose-600" />
                <p className="mt-2 text-xs font-medium text-rose-800">{error}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => void generateToken(card.id, purpose)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Try again
                </Button>
              </div>
            ) : qrImageUrl && tokenData ? (
              <>
                <div className="relative rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
                  <img
                    src={qrImageUrl}
                    alt="Single-use STAMPIFY loyalty QR pass"
                    className={`h-56 w-56 ${isExpired ? 'opacity-25 blur-[1px]' : ''}`}
                  />
                  {isExpired ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-white/80 p-4">
                      <p className="text-sm font-semibold text-rose-700">QR Token Expired</p>
                      <Button
                        variant="primary"
                        size="sm"
                        className="mt-2.5"
                        onClick={() => void generateToken(card.id, purpose)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Generate Fresh QR
                      </Button>
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs font-semibold">
                  <Clock
                    className={`h-4 w-4 ${isExpired ? 'text-rose-600' : 'text-emerald-600'}`}
                  />
                  <span className={isExpired ? 'text-rose-700' : 'text-slate-800 tabular-nums'}>
                    {isExpired
                      ? 'Expired — regenerate to scan'
                      : `Expires in ${formatCountdown(secondsLeft)}`}
                  </span>
                </div>

                <p className="mt-1.5 text-[11px] text-slate-500">
                  {purpose === 'stamp_earn'
                    ? 'Show this QR code to the merchant after garment stitching & payment.'
                    : 'Show this QR code to redeem 50% off ONE qualifying garment (min. ₹350).'}
                </p>
              </>
            ) : null}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/60 p-3 text-[11px] leading-relaxed text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              Single-use encrypted token. Only a SHA-256 hash is stored in the database, and this
              code becomes invalid immediately after one merchant scan or expiry.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/70 px-6 py-3.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void generateToken(card.id, purpose)}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            New QR
          </Button>
          <Button variant="primary" size="sm" onClick={handleClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}

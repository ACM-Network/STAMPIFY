import { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Gift,
  Info,
  MapPin,
  QrCode,
  RotateCw,
  ShieldCheck,
  Stamp,
  Store,
} from 'lucide-react';
import type { CustomerCardItem } from '../../services/customerLoyalty';
import type { LoyaltyCardStatus, QrTokenPurpose } from '../../types/database';
import { Button } from '../ui/Button';

/**
 * Structured pass payload prepared for future Apple Wallet / Google Wallet pass adapters.
 */
export interface LoyaltyPassDescriptor {
  serialNumber: string;
  issuerName: string;
  merchantName: string;
  programmeName: string;
  memberName: string;
  stampsEarned: number;
  stampsRequired: number;
  lifetimeStamps: number;
  rewardTitle: string;
  rewardReady: boolean;
  status: LoyaltyCardStatus;
}

export function buildLoyaltyPassDescriptor(
  card: CustomerCardItem,
  memberName: string,
): LoyaltyPassDescriptor {
  const required = card.program?.stamps_required ?? 5;
  return {
    serialNumber: card.public_card_id,
    issuerName: 'STAMPIFY',
    merchantName: card.shop?.shop_name ?? 'Participating Shop',
    programmeName: card.program?.program_name ?? 'Loyalty Programme',
    memberName,
    stampsEarned: card.current_stamps,
    stampsRequired: required,
    lifetimeStamps: card.total_stamps_earned,
    rewardTitle: card.program?.reward_title ?? 'Loyalty Reward',
    rewardReady: card.isRewardEligible,
    status: card.status,
  };
}

interface SignatureMembershipCardProps {
  card: CustomerCardItem;
  memberName: string;
  onOpenQr: (card: CustomerCardItem, purpose: QrTokenPurpose) => void;
}

function getSafeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function formatMemberSince(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

/**
 * Signature fintech-inspired digital loyalty membership card.
 * Preserves real membership IDs, stamp counts, reward eligibility, and QR triggers.
 */
export function SignatureMembershipCard({
  card,
  memberName,
  onOpenQr,
}: SignatureMembershipCardProps) {
  const [showBackDetails, setShowBackDetails] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const pass = buildLoyaltyPassDescriptor(card, memberName);
  const safeLogoUrl = getSafeImageUrl(card.shop?.logo_url);
  const slots = Math.min(pass.stampsRequired, 10);
  const filledCount = Math.min(pass.stampsEarned, pass.stampsRequired);
  const extraSlots = Math.max(0, pass.stampsRequired - 10);
  const progressPct = Math.min(
    100,
    Math.round((pass.stampsEarned / Math.max(1, pass.stampsRequired)) * 100),
  );
  const remainingStamps = Math.max(0, pass.stampsRequired - pass.stampsEarned);

  return (
    <article
      aria-label={`${pass.merchantName} membership card`}
      className={`group relative flex min-w-0 w-full flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-[#171923] via-[#131828] to-[#0b101d] p-5 text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${
        pass.rewardReady
          ? 'ring-1 ring-[#FF713D]/55'
          : 'ring-1 ring-white/15 hover:ring-[#2457F5]/60'
      }`}
    >
      {/* Controlled Cobalt & Metallic Ambient Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(36,87,245,0.28),transparent_58%)]"
      />
      {pass.rewardReady ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(255,113,61,0.16),transparent_52%)]"
        />
      ) : null}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
      />

      {/* Card Content */}
      <div className="relative z-10 min-w-0 space-y-4">
        {/* Top Row: Shop Branding & Membership Status */}
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {safeLogoUrl && !logoFailed ? (
              <img
                src={safeLogoUrl}
                alt={`${pass.merchantName} logo`}
                onError={() => setLogoFailed(true)}
                className="h-10 w-10 shrink-0 rounded-xl bg-white/10 object-cover ring-1 ring-white/20"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2457F5] to-[#1b44d1] text-white shadow-xs ring-1 ring-white/25">
                <Store className="h-4.5 w-4.5" strokeWidth={1.9} />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#93b0ff]">
                  STAMPIFY PASS
                </span>
                <span className="h-1 w-1 rounded-full bg-[#FF713D]" aria-hidden="true" />
              </div>
              <h3 className="mt-0.5 truncate text-base font-bold tracking-tight text-white">
                {pass.merchantName}
              </h3>
              <p className="truncate text-xs text-slate-300/80">{pass.programmeName}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {pass.rewardReady ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FF713D]/20 px-2.5 py-1 text-[11px] font-semibold text-[#ff9f7a] ring-1 ring-[#FF713D]/45">
                <Award className="h-3 w-3" />
                Unlocked
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-white/8 px-2.5 py-1 text-[11px] font-semibold text-slate-200 ring-1 ring-white/15 capitalize">
                {pass.status}
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowBackDetails((prev) => !prev)}
              aria-pressed={showBackDetails}
              title={showBackDetails ? 'Show stamp progress' : 'Show card details'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2457F5]"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Front Face: Stamp Visualization & Reward Banner OR Back Face: Pass Details */}
        {!showBackDetails ? (
          <>
            {/* Stamp Progress Section */}
            <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-xs">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Stamp Progress
                </span>
                <span className="text-xs font-bold text-white tabular-nums">
                  {pass.stampsEarned} / {pass.stampsRequired}{' '}
                  <span className="font-normal text-slate-400">
                    {pass.rewardReady ? '• Ready' : `• ${remainingStamps} left`}
                  </span>
                </span>
              </div>

              <div className="mt-3 grid grid-cols-5 gap-2">
                {Array.from({ length: slots }).map((_, idx) => {
                  const earned = idx < filledCount;
                  return (
                    <div
                      key={idx}
                      className={`flex h-10 items-center justify-center rounded-xl text-xs font-semibold transition-all duration-200 ${
                        earned
                          ? pass.rewardReady
                            ? 'bg-gradient-to-br from-[#FF713D] to-[#e55926] text-white shadow-sm ring-1 ring-white/30'
                            : 'bg-gradient-to-br from-[#2457F5] to-[#4b77ff] text-white shadow-sm ring-1 ring-white/25'
                          : 'border border-dashed border-white/15 bg-white/[0.03] text-slate-400'
                      }`}
                    >
                      {earned ? (
                        <Stamp className="h-4 w-4" strokeWidth={2.1} />
                      ) : (
                        <span className="font-mono text-[11px] tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {extraSlots > 0 ? (
                <p className="mt-2 text-right text-[11px] text-slate-400 tabular-nums">
                  +{extraSlots} additional stamp slots in programme
                </p>
              ) : null}

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    pass.rewardReady
                      ? 'bg-gradient-to-r from-[#FF713D] to-[#ff9f7a]'
                      : 'bg-gradient-to-r from-[#2457F5] to-[#688dff]'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Reward Status Strip */}
            <div
              className={`flex min-w-0 items-start gap-2.5 rounded-xl border p-3 text-xs ${
                pass.rewardReady
                  ? 'border-[#FF713D]/35 bg-[#FF713D]/12 text-white'
                  : 'border-white/10 bg-white/[0.03] text-slate-200'
              }`}
            >
              {pass.rewardReady ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FF713D]" />
              ) : (
                <Gift className="mt-0.5 h-4 w-4 shrink-0 text-[#93b0ff]" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">
                  {pass.rewardReady ? `Reward Unlocked: ${pass.rewardTitle}` : pass.rewardTitle}
                </p>
                {card.program?.reward_description ? (
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-300/85">
                    {card.program.reward_description}
                  </p>
                ) : null}
              </div>
            </div>
          </>
        ) : (
          /* Back Face: Membership & Programme Details */
          <div className="min-w-0 space-y-3 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#93b0ff]">
                <Info className="h-3.5 w-3.5" />
                Membership Details
              </span>
              <span className="text-[11px] text-slate-400">
                Since {formatMemberSince(card.created_at)}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">Category</dt>
                <dd className="mt-0.5 truncate font-medium text-white">
                  {card.shop?.category ?? 'Retail'}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">Programme</dt>
                <dd className="mt-0.5 truncate font-medium text-white">
                  {pass.programmeName}
                  {card.program?.version ? ` (v${card.program.version})` : ''}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                  Lifetime Stamps
                </dt>
                <dd className="mt-0.5 font-semibold text-white tabular-nums">
                  {pass.lifetimeStamps} earned
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">Status</dt>
                <dd className="mt-0.5 font-semibold capitalize text-white">{pass.status}</dd>
              </div>
            </dl>

            {card.shop?.address?.trim() ? (
              <p className="flex min-w-0 items-start gap-1.5 border-t border-white/10 pt-2.5 text-[11px] text-slate-300">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="line-clamp-2 min-w-0">{card.shop.address}</span>
              </p>
            ) : null}

            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#93b0ff]" />
              Single-use encrypted QR tokens protect every checkout scan.
            </p>
          </div>
        )}

        {/* Bank-Card Metadata Row: Member & Serial */}
        <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              Member
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-slate-100">{pass.memberName}</p>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              Membership ID
            </p>
            <p className="mt-0.5 truncate font-mono text-xs font-semibold tracking-wider text-slate-200">
              {pass.serialNumber}
            </p>
          </div>
        </div>
      </div>

      {/* Dedicated QR Access Dock */}
      <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3.5">
        <Button
          variant="primary"
          size="sm"
          className="min-w-0 flex-1"
          onClick={() => onOpenQr(card, 'stamp_earn')}
        >
          <QrCode className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Show Stamp QR</span>
        </Button>

        <Button
          variant={pass.rewardReady ? 'accent' : 'outline'}
          size="sm"
          className={`min-w-0 flex-1 ${
            pass.rewardReady
              ? ''
              : '!border-white/15 !bg-white/5 !text-slate-300 hover:!bg-white/10'
          }`}
          disabled={!pass.rewardReady}
          onClick={() => onOpenQr(card, 'reward_redeem')}
          title={
            pass.rewardReady
              ? 'Generate single-use reward redemption QR'
              : `Collect ${remainingStamps} more stamp(s) to unlock`
          }
        >
          <Gift className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Redeem QR</span>
        </Button>
      </div>
    </article>
  );
}

import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Gift,
  Info,
  Loader2,
  MapPin,
  Plus,
  Stamp,
  Store,
  X,
} from 'lucide-react';
import type { DiscoverableShop } from '../../services/shopDiscovery';
import { Button } from '../ui/Button';

interface ShopDetailModalProps {
  shop: DiscoverableShop | null;
  onClose: () => void;
  enrolledProgramIds?: Set<string>;
  onEnroll?: (programId: string) => Promise<void>;
}

function getSafeImageUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Modal presenting full shop details and available active loyalty programs.
 */
export function ShopDetailModal({
  shop,
  onClose,
  enrolledProgramIds,
  onEnroll,
}: ShopDetailModalProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [enrollingProgramId, setEnrollingProgramId] = useState<string | null>(null);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [enrollSuccess, setEnrollSuccess] = useState<string | null>(null);

  useEffect(() => {
    setImgFailed(false);
    setEnrollError(null);
    setEnrollSuccess(null);
  }, [shop?.id]);

  useEffect(() => {
    if (!shop) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, shop]);

  if (!shop) return null;

  const safeLogoUrl = getSafeImageUrl(shop.logo_url);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-detail-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 px-6 py-5">
          <div className="flex min-w-0 items-center gap-3.5">
            {safeLogoUrl && !imgFailed ? (
              <img
                src={safeLogoUrl}
                alt={`${shop.shop_name} logo`}
                onError={() => setImgFailed(true)}
                className="h-12 w-12 shrink-0 rounded-xl border border-slate-200/80 bg-slate-50 object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
                <Store className="h-6 w-6" strokeWidth={1.8} />
              </div>
            )}

            <div className="min-w-0">
              <h2 id="shop-detail-title" className="truncate text-lg font-semibold text-slate-900">
                {shop.shop_name}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                  {shop.category}
                </span>
                {shop.address?.trim() ? (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {shop.address}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close shop details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              About This Shop
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {shop.description?.trim() ||
                'Participating local merchant on the STAMPIFY digital loyalty platform.'}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Available Loyalty Programs
              </h3>
              <span className="text-xs font-medium text-slate-500">
                {shop.programs.length} {shop.programs.length === 1 ? 'program' : 'programs'}
              </span>
            </div>

            {enrollSuccess ? (
              <div
                role="status"
                className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{enrollSuccess}</span>
              </div>
            ) : null}

            {enrollError ? (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{enrollError}</span>
              </div>
            ) : null}

            {shop.programs.length === 0 ? (
              <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center text-sm text-slate-500">
                This shop has not published an active loyalty program yet.
              </div>
            ) : (
              <div className="mt-3 space-y-3.5">
                {shop.programs.map((program) => {
                  const previewSlots = Math.min(program.stamps_required, 10);

                  return (
                    <div
                      key={program.id}
                      className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Award className="h-4 w-4 text-emerald-600" />
                            <h4 className="text-sm font-semibold text-slate-900">
                              {program.program_name}
                            </h4>
                          </div>
                          {program.description?.trim() ? (
                            <p className="mt-1 text-xs leading-relaxed text-slate-600">
                              {program.description}
                            </p>
                          ) : null}
                        </div>

                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 tabular-nums">
                          <Stamp className="h-3.5 w-3.5" />
                          {program.stamps_required}{' '}
                          {program.stamps_required === 1 ? 'stamp' : 'stamps'}
                        </span>
                      </div>

                      <div className="mt-3.5 rounded-xl border border-emerald-200/70 bg-white p-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                          <Gift className="h-4 w-4 shrink-0 text-emerald-600" />
                          <span>Reward: {program.reward_title}</span>
                        </div>
                        {program.reward_description?.trim() ? (
                          <p className="mt-1 pl-6 text-xs text-slate-600">
                            {program.reward_description}
                          </p>
                        ) : null}

                        <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-6">
                          {Array.from({ length: previewSlots }).map((_, idx) => (
                            <span
                              key={idx}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-dashed border-emerald-300 bg-emerald-50/50 text-[10px] font-medium text-emerald-700"
                            >
                              {idx + 1}
                            </span>
                          ))}
                          {program.stamps_required > 10 ? (
                            <span className="text-[11px] font-medium text-slate-500">
                              +{program.stamps_required - 10} more
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {onEnroll ? (
                        <div className="mt-3.5 flex items-center justify-end">
                          {enrolledProgramIds?.has(program.id) ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                              Enrolled — Card in your wallet
                            </span>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={enrollingProgramId === program.id}
                              onClick={async () => {
                                setEnrollError(null);
                                setEnrollSuccess(null);
                                setEnrollingProgramId(program.id);
                                try {
                                  await onEnroll(program.id);
                                  setEnrollSuccess(
                                    `Joined "${program.program_name}"! Your loyalty card is ready in My Digital Loyalty Cards.`,
                                  );
                                } catch (err) {
                                  setEnrollError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Unable to join programme.',
                                  );
                                } finally {
                                  setEnrollingProgramId(null);
                                }
                              }}
                            >
                              {enrollingProgramId === program.id ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  Joining...
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3.5 w-3.5" />
                                  Join Programme
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {!onEnroll ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                Sign in with a customer account to join a shop&apos;s loyalty programme and generate
                your single-use QR pass.
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex justify-end border-t border-slate-200/80 bg-slate-50/70 px-6 py-4">
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}

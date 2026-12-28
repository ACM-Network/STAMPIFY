import { useState } from 'react';
import { ArrowRight, Gift, MapPin, Stamp, Store } from 'lucide-react';
import type { DiscoverableShop } from '../../services/shopDiscovery';
import { Button } from '../ui/Button';

interface ShopCardProps {
  shop: DiscoverableShop;
  onSelect: (shop: DiscoverableShop) => void;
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
 * Displays a participating active shop and its primary loyalty program summary.
 */
export function ShopCard({ shop, onSelect }: ShopCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeLogoUrl = getSafeImageUrl(shop.logo_url);
  const primaryProgram = shop.programs[0] ?? null;
  const extraProgramCount = Math.max(0, shop.programs.length - 1);

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all duration-150 hover:border-emerald-300/90 hover:shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {safeLogoUrl && !imgFailed ? (
              <img
                src={safeLogoUrl}
                alt={`${shop.shop_name} logo`}
                onError={() => setImgFailed(true)}
                className="h-11 w-11 shrink-0 rounded-xl border border-slate-200/80 bg-slate-50 object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
                <Store className="h-5 w-5" strokeWidth={1.8} />
              </div>
            )}

            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold text-slate-900">{shop.shop_name}</h3>
              <span className="mt-1 inline-flex items-center rounded-full border border-emerald-200/70 bg-emerald-50/80 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                {shop.category}
              </span>
            </div>
          </div>
        </div>

        <p className="mt-3.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
          {shop.description?.trim() || 'Participating local shop on the STAMPIFY loyalty network.'}
        </p>

        {shop.address?.trim() ? (
          <div className="mt-3 flex items-start gap-1.5 text-xs text-slate-500">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="line-clamp-1">{shop.address}</span>
          </div>
        ) : null}
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        {primaryProgram ? (
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                <Stamp className="h-3.5 w-3.5 text-emerald-700" />
                {primaryProgram.program_name}
              </span>
              <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80 tabular-nums">
                {primaryProgram.stamps_required}{' '}
                {primaryProgram.stamps_required === 1 ? 'stamp' : 'stamps'}
              </span>
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-800">
              <Gift className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span className="truncate">{primaryProgram.reward_title}</span>
            </p>
            {extraProgramCount > 0 ? (
              <p className="mt-1 text-[11px] font-medium text-emerald-700">
                +{extraProgramCount} more active {extraProgramCount === 1 ? 'program' : 'programs'}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200/70 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
            No active loyalty program published yet.
          </div>
        )}

        <Button
          variant="outline"
          size="sm"
          className="mt-3 w-full justify-between group-hover:border-emerald-200 group-hover:text-emerald-800"
          onClick={() => onSelect(shop)}
        >
          <span>View shop &amp; program details</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </article>
  );
}

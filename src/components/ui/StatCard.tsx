import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  description?: string;
  statusLabel?: string;
  icon?: LucideIcon;
  accent?: 'cobalt' | 'orange' | 'charcoal' | 'emerald';
  loading?: boolean;
}

const ICON_ACCENT_CLASSES: Record<NonNullable<StatCardProps['accent']>, string> = {
  cobalt: 'border-[#2457F5]/15 bg-[#eef2ff] text-[#2457F5]',
  orange: 'border-[#FF713D]/20 bg-[#FF713D]/10 text-[#d9501e]',
  charcoal: 'border-slate-200 bg-slate-100 text-[#171923]',
  emerald: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
};

/**
 * SaaS KPI card displaying a metric label, value, and optional status badge.
 */
export function StatCard({
  label,
  value,
  description,
  statusLabel,
  icon: Icon,
  accent = 'cobalt',
  loading = false,
}: StatCardProps) {
  if (loading) {
    return (
      <div
        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
        aria-busy="true"
        aria-label={`Loading ${label}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="h-4 w-24 animate-pulse rounded bg-slate-200/80" />
          <div className="h-9 w-9 animate-pulse rounded-xl bg-slate-100" />
        </div>
        <div className="mt-4 h-7 w-16 animate-pulse rounded bg-slate-200/80" />
        <div className="mt-2 h-3.5 w-32 animate-pulse rounded bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-colors duration-150 hover:border-slate-300">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#171923] tabular-nums">
            {value}
          </p>
        </div>
        {Icon ? (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${ICON_ACCENT_CLASSES[accent]}`}
          >
            <Icon className="h-5 w-5" strokeWidth={1.85} />
          </div>
        ) : null}
      </div>

      {(description || statusLabel) && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t border-slate-100 pt-3">
          {description ? (
            <span className="truncate text-xs leading-snug text-slate-500">{description}</span>
          ) : (
            <span />
          )}
          {statusLabel ? (
            <span className="inline-flex shrink-0 items-center rounded-full bg-[#F5F7FC] px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200/80">
              {statusLabel}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

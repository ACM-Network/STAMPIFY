import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  description?: string;
  statusLabel?: string;
  icon?: LucideIcon;
  loading?: boolean;
}

/**
 * Fintech/SaaS KPI card displaying a metric label, value, and optional status badge.
 */
export function StatCard({
  label,
  value,
  description,
  statusLabel,
  icon: Icon,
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
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-colors duration-150 hover:border-slate-300/90">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        {Icon ? (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50/80 text-emerald-700">
            <Icon className="h-5 w-5" strokeWidth={1.8} />
          </div>
        ) : null}
      </div>

      {(description || statusLabel) && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t border-slate-100 pt-3">
          {description ? (
            <span className="text-xs leading-snug text-slate-500">{description}</span>
          ) : (
            <span />
          )}
          {statusLabel ? (
            <span className="inline-flex shrink-0 items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {statusLabel}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

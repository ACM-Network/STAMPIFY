import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  variant?: 'spinner' | 'skeleton' | 'page';
  title?: string;
  description?: string;
  rows?: number;
}

/**
 * Reusable loading indicator supporting spinner, skeleton card, and full-page states.
 */
export function LoadingState({
  variant = 'spinner',
  title = 'Loading workspace data',
  description = 'Preparing your STAMPIFY view...',
  rows = 3,
}: LoadingStateProps) {
  if (variant === 'skeleton') {
    return (
      <div
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
        role="status"
        aria-live="polite"
        aria-label={title}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-2">
            <div className="h-4 w-40 animate-pulse rounded bg-slate-200/80" />
            <div className="h-3 w-64 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-100" />
        </div>
        <div className="mt-5 space-y-3.5">
          {Array.from({ length: rows }).map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-3.5"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 animate-pulse rounded-lg bg-slate-100" />
                <div className="space-y-2">
                  <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200/80" />
                  <div className="h-3 w-48 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
              <div className="h-6 w-16 animate-pulse rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const containerClass =
    variant === 'page'
      ? 'flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-xs'
      : 'flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-10 text-center shadow-xs';

  return (
    <div className={containerClass} role="status" aria-live="polite">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
      <p className="mt-4 text-sm font-semibold text-slate-900">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p> : null}
    </div>
  );
}

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  badge?: string;
  action?: ReactNode;
  className?: string;
}

/**
 * Clean placeholder state for sections awaiting data or user action.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  badge,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center ${className}`}
    >
      {Icon ? (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#2457F5]/15 bg-[#eef2ff] text-[#2457F5]">
          <Icon className="h-6 w-6" strokeWidth={1.75} />
        </div>
      ) : null}

      {badge ? (
        <span className="mb-2.5 inline-flex items-center rounded-full border border-[#2457F5]/20 bg-[#eef2ff] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#2457F5]">
          {badge}
        </span>
      ) : null}

      <h3 className="text-base font-semibold text-[#171923]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">{description}</p>

      {action ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{action}</div>
      ) : null}
    </div>
  );
}

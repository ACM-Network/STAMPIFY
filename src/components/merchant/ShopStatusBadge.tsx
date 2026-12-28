import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import type { ShopStatus } from '../../types/database';

interface ShopStatusBadgeProps {
  status: ShopStatus;
}

const STATUS_META: Record<
  ShopStatus,
  { label: string; className: string; icon: typeof Clock }
> = {
  pending: {
    label: 'Pending Approval',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
    icon: Clock,
  },
  active: {
    label: 'Approved & Active',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: CheckCircle2,
  },
  suspended: {
    label: 'Suspended / Rejected',
    className: 'border-rose-200 bg-rose-50 text-rose-800',
    icon: ShieldAlert,
  },
};

export function ShopStatusBadge({ status }: ShopStatusBadgeProps) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {meta.label}
    </span>
  );
}

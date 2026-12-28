import { Activity, ArrowRight } from 'lucide-react';
import type { AdminModerationLogItem } from '../../services/adminModeration';
import { EmptyState } from '../ui/EmptyState';

interface ModerationHistoryPanelProps {
  logs: AdminModerationLogItem[];
}

function formatTimestamp(iso: string): string {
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

const STATUS_TEXT_CLASS: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  suspended: 'bg-rose-50 text-rose-800 border-rose-200',
};

/**
 * Displays chronological audit records from `public.shop_moderation_logs`.
 */
export function ModerationHistoryPanel({ logs }: ModerationHistoryPanelProps) {
  return (
    <aside
      id="moderation-history"
      aria-label="Moderation history"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
          <Activity className="h-4.5 w-4.5" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Moderation History</h2>
          <p className="text-xs text-slate-500">Audit trail of shop submissions &amp; reviews</p>
        </div>
      </div>

      {logs.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={Activity}
            title="No moderation events yet"
            description="Shop registrations, approvals, and suspensions are automatically logged here."
          />
        </div>
      ) : (
        <ol className="mt-4 space-y-3">
          {logs.map((log) => (
            <li
              key={log.id}
              className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-slate-900">{log.shopName}</p>
                <span className="shrink-0 text-[11px] text-slate-400">
                  {formatTimestamp(log.created_at)}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {log.previous_status ? (
                  <>
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                        STATUS_TEXT_CLASS[log.previous_status] ?? 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {log.previous_status}
                    </span>
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                  </>
                ) : null}
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                    STATUS_TEXT_CLASS[log.new_status] ?? 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {log.new_status}
                </span>
              </div>

              {log.reason?.trim() ? (
                <p className="mt-2 text-slate-600">{log.reason}</p>
              ) : null}

              <p className="mt-1.5 text-[11px] text-slate-400">
                By: {log.actorName ?? 'System / SQL'}
              </p>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}

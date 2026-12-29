import { useState } from 'react';
import { Activity, AlertCircle, Gift, Stamp } from 'lucide-react';
import { ModerationHistoryPanel } from '../../../components/admin/ModerationHistoryPanel';
import { PageHeader } from '../../../components/layout/PageHeader';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingState } from '../../../components/ui/LoadingState';
import { useAdminPortal } from './AdminPortalLayout';

type AuditTab = 'moderation' | 'stamps' | 'redemptions';

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/**
 * Admin Transactions & Audit view combining moderation history, stamp transactions, and reward redemptions.
 */
export function AdminAuditPage() {
  const { workspace } = useAdminPortal();
  const { logs, transactions, redemptions, ledgerWarning, isLoading } = workspace;

  const [activeTab, setActiveTab] = useState<AuditTab>('moderation');

  const tabs: Array<{ key: AuditTab; label: string; count: number }> = [
    { key: 'moderation', label: 'Moderation Audit Log', count: logs.length },
    { key: 'stamps', label: 'Stamp Transactions', count: transactions.length },
    { key: 'redemptions', label: 'Reward Redemptions', count: redemptions.length },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions & Audit"
        description="Inspect platform-wide shop moderation logs, stamp awards, and reward redemptions."
        badge={`${logs.length + transactions.length + redemptions.length} Entries`}
      />

      {ledgerWarning ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{ledgerWarning}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#2457F5] text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-[#F5F7FC] hover:text-[#171923]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.2 text-[11px] tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <LoadingState variant="skeleton" title="Loading audit records" rows={4} />
      ) : activeTab === 'moderation' ? (
        <ModerationHistoryPanel logs={logs} />
      ) : activeTab === 'stamps' ? (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eef2ff] text-[#2457F5]">
              <Stamp className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#171923]">Stamp Transactions</h2>
              <p className="text-xs text-slate-500">Latest 50 stamp issuance events across STAMPIFY</p>
            </div>
          </div>

          {transactions.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Activity}
                title="No stamp transactions recorded"
                description="Stamp awards issued by merchants will appear here."
              />
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {transactions.map((tx) => (
                <li
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F5F7FC] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#171923]">
                      +{tx.stamps_awarded} {tx.stamps_awarded === 1 ? 'Stamp' : 'Stamps'} &bull;{' '}
                      <code className="font-mono">{tx.transaction_reference}</code>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Mode: <code>{tx.verification_mode}</code> &bull; Card:{' '}
                      <code className="font-mono">{tx.loyalty_card_id.slice(0, 8)}…</code>
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {formatTimestamp(tx.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF713D]/15 text-[#d9501e]">
              <Gift className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#171923]">Reward Redemptions</h2>
              <p className="text-xs text-slate-500">Latest 50 reward redemptions across STAMPIFY</p>
            </div>
          </div>

          {redemptions.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Gift}
                title="No reward redemptions recorded"
                description="Verified single-garment redemptions will appear here."
              />
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {redemptions.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F5F7FC] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#171923]">
                      {r.discount_percent}% off {r.applied_garment_count} garment (−
                      {r.stamps_deducted} stamps) &bull;{' '}
                      <code className="font-mono">{r.redemption_reference}</code>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {r.qualifying_garment_price_inr != null
                        ? `Regular ₹${r.qualifying_garment_price_inr} → Payable ₹${r.final_garment_price_inr}`
                        : r.reward_description}{' '}
                      &bull; Status: <strong className="uppercase">{r.status}</strong>
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {formatTimestamp(r.redeemed_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

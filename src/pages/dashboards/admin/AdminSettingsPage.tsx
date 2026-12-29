import { Lock, QrCode, ShieldCheck } from 'lucide-react';
import { AccountProfileCard } from '../../../components/layout/AccountProfileCard';
import { PageHeader } from '../../../components/layout/PageHeader';
import { PilotRulesCard } from '../../../components/merchant/PilotRulesCard';

/**
 * Admin Platform Settings & Governance Overview page.
 */
export function AdminSettingsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Platform Settings"
        description="Manage administrator profile details and inspect active platform security policies."
        badge="Admin"
      />

      <AccountProfileCard />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2457F5]/15 bg-[#eef2ff] text-[#2457F5]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#171923]">Security &amp; RLS Posture</h2>
              <p className="text-xs text-slate-500">
                Active database-enforced rules protecting STAMPIFY
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-3 text-xs text-slate-600">
            <li className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-[#F5F7FC] p-3">
              <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-[#2457F5]" />
              <span>
                <strong>Single-Use Ephemeral QR Tokens:</strong> Issued for 30–300s via{' '}
                <code>issue_card_qr_token</code>, SHA-256 hashed in PostgreSQL, and invalidated
                atomically on scan.
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-[#F5F7FC] p-3">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#2457F5]" />
              <span>
                <strong>RPC-Enforced Moderation &amp; Roles:</strong> Shop status transitions run
                exclusively through <code>moderate_shop_status</code> with mandatory audit logging
                in <code>shop_moderation_logs</code>.
              </span>
            </li>
          </ul>
        </section>

        <PilotRulesCard />
      </div>
    </div>
  );
}

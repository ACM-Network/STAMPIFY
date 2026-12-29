import { CheckCircle2, Gift, IndianRupee, ScanLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../../components/layout/PageHeader';
import { PilotRulesCard } from '../../../components/merchant/PilotRulesCard';
import { buttonClasses } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingState } from '../../../components/ui/LoadingState';
import { StatCard } from '../../../components/ui/StatCard';
import { useMerchantPortal } from './MerchantPortalLayout';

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
 * Merchant Reward Redemptions page showing ₹350 validation rules and redemption history.
 */
export function MerchantRedemptionsPage() {
  const { workspace } = useMerchantPortal();
  const { activity, isLoading } = workspace;

  const totalDiscountInr = activity.redemptions.reduce(
    (sum, r) => sum + (r.discount_amount_inr ?? 0),
    0,
  );
  const totalPayableInr = activity.redemptions.reduce(
    (sum, r) => sum + (r.final_garment_price_inr ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reward Redemptions"
        description="Inspect single-garment reward redemptions and ₹350 minimum eligibility criteria."
        badge={`${activity.redemptions.length} Redeemed`}
        actions={
          <Link to="/merchant/terminal" className={buttonClasses('primary', 'sm')}>
            <ScanLine className="h-3.5 w-3.5" />
            Validate Redeem QR
          </Link>
        }
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Redemptions"
          value={isLoading ? '—' : activity.redemptions.length}
          description="Verified reward passes"
          statusLabel="50% Off"
          icon={Gift}
          accent="orange"
          loading={isLoading}
        />
        <StatCard
          label="Total Discounts Applied"
          value={isLoading ? '—' : `₹${totalDiscountInr.toFixed(2)}`}
          description="Across single qualifying garments"
          statusLabel="Min ₹350"
          icon={IndianRupee}
          accent="cobalt"
          loading={isLoading}
        />
        <StatCard
          label="Net Garment Revenue"
          value={isLoading ? '—' : `₹${totalPayableInr.toFixed(2)}`}
          description="Final payable garment totals"
          statusLabel="Verified"
          icon={CheckCircle2}
          accent="charcoal"
          loading={isLoading}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#171923]">Redemption History</h2>
              <p className="text-xs text-slate-500">
                Single-garment discounts processed through your terminal
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="mt-4">
              <LoadingState variant="skeleton" title="Loading redemptions" rows={3} />
            </div>
          ) : activity.warning ? (
            <p className="mt-4 text-xs text-amber-800">{activity.warning}</p>
          ) : activity.redemptions.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Gift}
                badge="No Redemptions Yet"
                title="No rewards redeemed yet"
                description="When a customer reaches 5 stamps and presents a Reward Redemption QR pass in the terminal, it will appear here."
                action={
                  <Link to="/merchant/terminal" className={buttonClasses('primary', 'sm')}>
                    Open QR Terminal
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {activity.redemptions.map((r) => (
                <li
                  key={r.id}
                  className="rounded-2xl border border-slate-200/80 bg-[#F5F7FC] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#171923]">
                        {r.discount_percent}% off {r.applied_garment_count} qualifying garment
                      </p>
                      <p className="mt-0.5 text-slate-500">
                        Reference: <code className="font-mono">{r.redemption_reference}</code>
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-emerald-700 ring-1 ring-emerald-200">
                      {r.status}
                    </span>
                  </div>

                  <div className="mt-3 grid gap-2 rounded-xl border border-slate-200/80 bg-white p-3 sm:grid-cols-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                        Regular Price
                      </p>
                      <p className="mt-0.5 font-semibold text-[#171923] tabular-nums">
                        ₹{r.qualifying_garment_price_inr ?? '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                        50% Discount
                      </p>
                      <p className="mt-0.5 font-semibold text-[#d9501e] tabular-nums">
                        −₹{r.discount_amount_inr ?? '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                        Final Payable
                      </p>
                      <p className="mt-0.5 font-bold text-[#2457F5] tabular-nums">
                        ₹{r.final_garment_price_inr ?? '—'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      Stamps deducted: <strong>{r.stamps_deducted}</strong> &bull;{' '}
                      {r.verification_mode}
                    </span>
                    <span>{formatTimestamp(r.redeemed_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div>
          <PilotRulesCard />
        </div>
      </div>
    </div>
  );
}

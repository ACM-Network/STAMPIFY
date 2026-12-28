import { CheckCircle2, ShieldCheck } from 'lucide-react';

const APPROVED_PILOT_RULES = [
  'One stamp per individual garment.',
  'A garment qualifies after stitching is completed and payment is confirmed.',
  'Five stamps unlock the reward.',
  'Reward: 50% discount on one qualifying garment.',
  'Minimum regular stitching price: ₹350.',
  'Discount applies to one garment only, not the entire bill.',
];

/**
 * Displays the approved STAMPIFY initial pilot programme business rules verbatim.
 */
export function PilotRulesCard() {
  return (
    <aside
      aria-label="Approved initial pilot programme rules"
      className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
          <ShieldCheck className="h-4.5 w-4.5" />
        </div>
        <div>
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
            Initial Pilot Rules
          </span>
          <h2 className="mt-0.5 text-sm font-semibold text-slate-900">
            Approved Tailoring Pilot Criteria
          </h2>
        </div>
      </div>

      <ul className="mt-4 space-y-2.5">
        {APPROVED_PILOT_RULES.map((rule) => (
          <li key={rule} className="flex items-start gap-2 text-xs leading-relaxed text-slate-700">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>{rule}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

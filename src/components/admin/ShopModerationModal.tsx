import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, ShieldAlert, X } from 'lucide-react';
import type { AdminShopRecord } from '../../services/adminModeration';
import type { ShopStatus } from '../../types/database';
import { Button } from '../ui/Button';
import { ShopStatusBadge } from '../merchant/ShopStatusBadge';

export interface PendingModerationAction {
  shop: AdminShopRecord;
  targetStatus: Extract<ShopStatus, 'active' | 'suspended'>;
}

interface ShopModerationModalProps {
  pendingAction: PendingModerationAction | null;
  onClose: () => void;
  onConfirm: (params: {
    shopId: string;
    newStatus: ShopStatus;
    reason: string;
  }) => Promise<void>;
}

/**
 * Confirmation modal before executing `moderate_shop_status` RPC.
 */
export function ShopModerationModal({
  pendingAction,
  onClose,
  onConfirm,
}: ShopModerationModalProps) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingAction) return;
    setErrorMessage(null);
    setReason(
      pendingAction.targetStatus === 'active'
        ? 'Approved after admin review'
        : '',
    );
  }, [pendingAction]);

  useEffect(() => {
    if (!pendingAction) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, pendingAction, submitting]);

  if (!pendingAction) return null;

  const { shop, targetStatus } = pendingAction;
  const isApproving = targetStatus === 'active';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmed = reason.trim();
    if (!isApproving && trimmed.length < 3) {
      setErrorMessage('Please enter a reason (at least 3 characters) for suspending this shop.');
      return;
    }

    if (trimmed.length > 500) {
      setErrorMessage('Moderation reason cannot exceed 500 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm({
        shopId: shop.id,
        newStatus: targetStatus,
        reason: trimmed,
      });
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to moderate shop.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="moderation-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={() => {
          if (!submitting) onClose();
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isApproving
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                  : 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/70'
              }`}
            >
              {isApproving ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <ShieldAlert className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 id="moderation-modal-title" className="text-base font-semibold text-slate-900">
                {isApproving ? 'Confirm Shop Approval' : 'Confirm Shop Suspension'}
              </h2>
              <p className="text-xs text-slate-500">
                This action is recorded in the permanent moderation audit log.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Close confirmation dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4 px-6 py-5" noValidate>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">{shop.shop_name}</span>
              <ShopStatusBadge status={shop.status} />
            </div>
            <p className="mt-1 text-slate-500">
              Merchant: <span className="font-medium text-slate-700">{shop.ownerName}</span> &bull;{' '}
              {shop.category}
            </p>
            <p className="mt-1 text-slate-500">
              Target status:{' '}
              <span
                className={`font-semibold ${isApproving ? 'text-emerald-700' : 'text-rose-700'}`}
              >
                {isApproving ? 'Approved & Active (active)' : 'Suspended (suspended)'}
              </span>
            </p>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <div>
            <label htmlFor="moderation-reason" className="block text-xs font-medium text-slate-700">
              Moderation reason {!isApproving ? <span className="text-rose-500">*</span> : '(optional)'}
            </label>
            <textarea
              id="moderation-reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={submitting}
              placeholder={
                isApproving
                  ? 'e.g. Verified shop details and pilot eligibility'
                  : 'Explain why this shop is being suspended...'
              }
              className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            <p className="mt-1 text-right text-[11px] text-slate-400 tabular-nums">
              {reason.length}/500
            </p>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={isApproving ? 'primary' : 'outline'}
              size="sm"
              disabled={submitting}
              className={
                !isApproving
                  ? 'border-rose-600 bg-rose-600 text-white hover:bg-rose-700 hover:text-white'
                  : ''
              }
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Applying...
                </>
              ) : isApproving ? (
                'Approve Shop'
              ) : (
                'Suspend Shop'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

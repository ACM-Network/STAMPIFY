import { useState } from 'react';
import { AlertCircle, CreditCard, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import type { UseCustomerWalletResult } from '../../hooks/useCustomerWallet';
import type { CustomerCardItem } from '../../services/customerLoyalty';
import type { QrTokenPurpose } from '../../types/database';
import { Button, buttonClasses } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { LoadingState } from '../ui/LoadingState';
import { QrPassModal } from './QrPassModal';
import { SignatureMembershipCard } from './SignatureMembershipCard';

interface CustomerWalletSectionProps {
  wallet: UseCustomerWalletResult;
}

/**
 * Displays the authenticated customer's signature digital loyalty cards,
 * stamp progress, membership IDs, and single-use QR pass modal trigger.
 */
export function CustomerWalletSection({ wallet }: CustomerWalletSectionProps) {
  const { user, profile } = useAuth();
  const [qrState, setQrState] = useState<{
    card: CustomerCardItem;
    purpose: QrTokenPurpose;
  } | null>(null);

  const { cards, isLoading, isRefreshing, error, ledgerWarning, refresh } = wallet;
  const memberName = profile?.full_name?.trim() || user?.email || 'STAMPIFY Member';

  return (
    <section id="my-cards" aria-label="My digital loyalty cards" className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[#171923]">Signature Membership Cards</h2>
          <p className="text-xs text-slate-500">
            Present your single-use stamp or reward QR pass at checkout.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void refresh()}
          disabled={isLoading || isRefreshing}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading || isRefreshing ? 'animate-spin' : ''}`} />
          Refresh wallet
        </Button>
      </div>

      {ledgerWarning ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{ledgerWarning}</span>
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid gap-5 md:grid-cols-2">
          <LoadingState variant="skeleton" title="Loading loyalty cards" rows={2} />
          <LoadingState variant="skeleton" title="Loading stamp progress" rows={2} />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-10 text-center shadow-xs"
        >
          <AlertCircle className="h-7 w-7 text-rose-600" />
          <h3 className="mt-2.5 text-sm font-semibold text-[#171923]">
            Unable to load loyalty wallet
          </h3>
          <p className="mt-1 text-xs text-slate-500">{error}</p>
          <Button variant="primary" size="sm" className="mt-4" onClick={() => void refresh()}>
            Try again
          </Button>
        </div>
      ) : cards.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          badge="No Cards Yet"
          title="Join a shop programme to get your first card"
          description="Explore participating local shops and click Join Programme to receive your digital loyalty card."
          action={
            <Link to="/customer/discover" className={buttonClasses('primary', 'sm')}>
              Discover Shops
            </Link>
          }
        />
      ) : (
        <div className="grid min-w-0 gap-5 md:grid-cols-2">
          {cards.map((card) => (
            <SignatureMembershipCard
              key={card.id}
              card={card}
              memberName={memberName}
              onOpenQr={(selectedCard, purpose) =>
                setQrState({ card: selectedCard, purpose })
              }
            />
          ))}
        </div>
      )}

      <QrPassModal
        card={qrState?.card ?? null}
        initialPurpose={qrState?.purpose ?? 'stamp_earn'}
        onClose={() => setQrState(null)}
        onTokenLifecycleChange={() => void refresh()}
      />
    </section>
  );
}

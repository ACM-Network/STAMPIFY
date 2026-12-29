import { Link } from 'react-router-dom';
import { CustomerWalletSection } from '../../../components/customer/CustomerWalletSection';
import { PageHeader } from '../../../components/layout/PageHeader';
import { buttonClasses } from '../../../components/ui/Button';
import { useCustomerPortal } from './CustomerPortalLayout';

/**
 * Customer Loyalty Cards page displaying enrolled cards, stamp progress, and QR pass modal.
 */
export function CustomerCardsPage() {
  const { wallet } = useCustomerPortal();

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Loyalty Cards"
        description="View your enrolled shop cards, track individual stamp progress, and generate single-use checkout QR codes."
        badge={`${wallet.cards.length} Cards`}
        actions={
          <Link to="/customer/discover" className={buttonClasses('outline', 'sm')}>
            Join More Shops
          </Link>
        }
      />

      <CustomerWalletSection wallet={wallet} />
    </div>
  );
}

import { ShopDiscoverySection } from '../../../components/customer/ShopDiscoverySection';
import { PageHeader } from '../../../components/layout/PageHeader';
import { useCustomerPortal } from './CustomerPortalLayout';

/**
 * Customer Discover Shops page for searching local shops and enrolling in programmes.
 */
export function CustomerDiscoverPage() {
  const { wallet, discovery } = useCustomerPortal();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discover Local Shops"
        description="Browse active shops on STAMPIFY and join a loyalty programme to receive your digital stamp card."
        badge={`${discovery.shops.length} Active`}
      />

      <ShopDiscoverySection
        discovery={discovery}
        enrolledProgramIds={wallet.enrolledProgramIds}
        onEnroll={wallet.enroll}
      />
    </div>
  );
}

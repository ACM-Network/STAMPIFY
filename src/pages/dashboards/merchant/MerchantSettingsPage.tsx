import { AccountProfileCard } from '../../../components/layout/AccountProfileCard';
import { PageHeader } from '../../../components/layout/PageHeader';
import { ShopManagementCard } from '../../../components/merchant/ShopManagementCard';
import { LoadingState } from '../../../components/ui/LoadingState';
import { useMerchantPortal } from './MerchantPortalLayout';

/**
 * Merchant Shop & Account Settings page.
 */
export function MerchantSettingsPage() {
  const { workspace } = useMerchantPortal();
  const {
    shops,
    selectedShop,
    selectedShopLogs,
    setSelectedShopId,
    submitNewShop,
    saveShopEdits,
    isLoading,
  } = workspace;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Shop Settings"
        description="Configure your public shop profile, submit new shops for approval, and manage your account."
        badge="Merchant"
      />

      {isLoading ? (
        <LoadingState variant="skeleton" title="Loading shop profile" rows={3} />
      ) : (
        <ShopManagementCard
          shops={shops}
          selectedShop={selectedShop}
          moderationLogs={selectedShopLogs}
          onSelectShop={setSelectedShopId}
          onCreateShop={submitNewShop}
          onUpdateShop={saveShopEdits}
        />
      )}

      <AccountProfileCard />
    </div>
  );
}

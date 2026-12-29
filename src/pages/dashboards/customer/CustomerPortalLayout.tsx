import { RefreshCw } from 'lucide-react';
import { Outlet, useOutletContext } from 'react-router-dom';
import { DashboardLayout } from '../../../components/layout/DashboardLayout';
import { Button } from '../../../components/ui/Button';
import { useCustomerWallet, type UseCustomerWalletResult } from '../../../hooks/useCustomerWallet';
import { useShopDiscovery, type UseShopDiscoveryResult } from '../../../hooks/useShopDiscovery';

export interface CustomerPortalContextValue {
  wallet: UseCustomerWalletResult;
  discovery: UseShopDiscoveryResult;
}

export function useCustomerPortal(): CustomerPortalContextValue {
  return useOutletContext<CustomerPortalContextValue>();
}

/**
 * Shared portal wrapper for all Customer routes, keeping wallet & discovery state cached across tabs.
 */
export function CustomerPortalLayout() {
  const wallet = useCustomerWallet();
  const discovery = useShopDiscovery();

  const isSyncing = wallet.isLoading || wallet.isRefreshing || discovery.isLoading;

  async function handleRefreshAll() {
    await Promise.all([wallet.refresh(), discovery.refresh()]);
  }

  return (
    <DashboardLayout
      role="customer"
      navBadges={{
        '/customer/rewards':
          wallet.readyRewardsCount > 0 ? wallet.readyRewardsCount : undefined,
      }}
      headerActions={
        <Button
          variant="outline"
          size="sm"
          onClick={() => void handleRefreshAll()}
          disabled={isSyncing}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      }
    >
      <Outlet context={{ wallet, discovery } satisfies CustomerPortalContextValue} />
    </DashboardLayout>
  );
}

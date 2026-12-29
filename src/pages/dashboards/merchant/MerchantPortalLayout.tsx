import { RefreshCw } from 'lucide-react';
import { Outlet, useOutletContext } from 'react-router-dom';
import { DashboardLayout } from '../../../components/layout/DashboardLayout';
import { Button } from '../../../components/ui/Button';
import {
  useMerchantWorkspace,
  type UseMerchantWorkspaceResult,
} from '../../../hooks/useMerchantWorkspace';

export interface MerchantPortalContextValue {
  workspace: UseMerchantWorkspaceResult;
}

export function useMerchantPortal(): MerchantPortalContextValue {
  return useOutletContext<MerchantPortalContextValue>();
}

/**
 * Shared portal wrapper for all Merchant routes, caching shop, programme, customer, and activity state.
 */
export function MerchantPortalLayout() {
  const workspace = useMerchantWorkspace();
  const isSyncing = workspace.isLoading || workspace.isRefreshing;

  return (
    <DashboardLayout
      role="merchant"
      navBadges={{
        '/merchant/customers':
          workspace.totalEnrolledCards > 0 ? workspace.totalEnrolledCards : undefined,
      }}
      headerActions={
        <Button
          variant="outline"
          size="sm"
          onClick={() => void workspace.refresh()}
          disabled={isSyncing}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      }
    >
      <Outlet context={{ workspace } satisfies MerchantPortalContextValue} />
    </DashboardLayout>
  );
}

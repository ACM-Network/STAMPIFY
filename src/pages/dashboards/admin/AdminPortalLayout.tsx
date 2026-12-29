import { useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { Outlet, useOutletContext } from 'react-router-dom';
import {
  ShopModerationModal,
  type PendingModerationAction,
} from '../../../components/admin/ShopModerationModal';
import { DashboardLayout } from '../../../components/layout/DashboardLayout';
import { Button } from '../../../components/ui/Button';
import {
  useAdminWorkspace,
  type UseAdminWorkspaceResult,
} from '../../../hooks/useAdminWorkspace';

export interface AdminPortalContextValue {
  workspace: UseAdminWorkspaceResult;
  requestModeration: (action: PendingModerationAction) => void;
}

export function useAdminPortal(): AdminPortalContextValue {
  return useOutletContext<AdminPortalContextValue>();
}

/**
 * Shared portal wrapper for all Admin routes, providing cached workspace state and moderation modal.
 */
export function AdminPortalLayout() {
  const workspace = useAdminWorkspace();
  const [pendingAction, setPendingAction] = useState<PendingModerationAction | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isSyncing = workspace.isLoading || workspace.isRefreshing;

  function requestModeration(action: PendingModerationAction) {
    setSuccessMessage(null);
    setPendingAction(action);
  }

  async function handleConfirmModeration(params: {
    shopId: string;
    newStatus: 'pending' | 'active' | 'suspended';
    reason: string;
  }) {
    setSuccessMessage(null);
    await workspace.performModeration(params);
    const targetName = pendingAction?.shop.shop_name ?? 'Shop';
    setSuccessMessage(
      `${targetName} updated to "${params.newStatus}" and logged to moderation history.`,
    );
  }

  return (
    <DashboardLayout
      role="admin"
      navBadges={{
        '/admin/approvals':
          workspace.stats.pendingShops > 0 ? workspace.stats.pendingShops : undefined,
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
      {successMessage ? (
        <div
          role="status"
          className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-900"
        >
          <span className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <Outlet context={{ workspace, requestModeration } satisfies AdminPortalContextValue} />

      <ShopModerationModal
        pendingAction={pendingAction}
        onClose={() => setPendingAction(null)}
        onConfirm={handleConfirmModeration}
      />
    </DashboardLayout>
  );
}

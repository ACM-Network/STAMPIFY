import { useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  RefreshCw,
  Users,
} from 'lucide-react';
import {
  ShopModerationModal,
  type PendingModerationAction,
} from '../../components/admin/ShopModerationModal';
import { ModerationHistoryPanel } from '../../components/admin/ModerationHistoryPanel';
import { ShopDirectoryPanel } from '../../components/admin/ShopDirectoryPanel';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { LoadingState } from '../../components/ui/LoadingState';
import { StatCard } from '../../components/ui/StatCard';
import { useAdminWorkspace } from '../../hooks/useAdminWorkspace';

/**
 * Authenticated Platform Admin Console for shop approval, suspension, and moderation audit history.
 */
export function AdminDashboardPage() {
  const {
    filteredShops,
    logs,
    stats,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    isLoading,
    isRefreshing,
    error,
    refresh,
    performModeration,
  } = useAdminWorkspace();

  const [pendingAction, setPendingAction] = useState<PendingModerationAction | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleConfirmModeration(params: {
    shopId: string;
    newStatus: 'pending' | 'active' | 'suspended';
    reason: string;
  }) {
    setSuccessMessage(null);
    await performModeration(params);
    const targetName = pendingAction?.shop.shop_name ?? 'Shop';
    setSuccessMessage(
      `${targetName} updated to "${params.newStatus}" and logged to moderation history.`,
    );
  }

  return (
    <DashboardLayout role="admin">
      <PageHeader
        title="Admin Console"
        description="Review merchant shop submissions, manage approvals, and monitor moderation history."
        badge="Shop Moderation"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            disabled={isLoading || isRefreshing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading || isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      <section
        aria-label="Platform admin overview metrics"
        className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Pending Approval"
          value={isLoading ? '—' : stats.pendingShops}
          description="Shops awaiting review"
          statusLabel={stats.pendingShops > 0 ? 'Action needed' : 'Clear'}
          icon={Clock}
          loading={isLoading}
        />
        <StatCard
          label="Active Shops"
          value={isLoading ? '—' : stats.activeShops}
          description={`${stats.totalShops} total · ${stats.suspendedShops} suspended`}
          statusLabel="Live"
          icon={Building2}
          loading={isLoading}
        />
        <StatCard
          label="Registered Users"
          value={isLoading ? '—' : stats.totalUsers}
          description={`${stats.merchantCount} merchants · ${stats.customerCount} customers`}
          statusLabel="Live"
          icon={Users}
          loading={isLoading}
        />
        <StatCard
          label="Loyalty Cards"
          value={isLoading ? '—' : stats.totalLoyaltyCards}
          description={`Across ${stats.totalPrograms} programmes`}
          statusLabel="Live"
          icon={CreditCard}
          loading={isLoading}
        />
      </section>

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

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-12 text-center shadow-xs"
        >
          <AlertCircle className="h-8 w-8 text-rose-600" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            Unable to load admin moderation workspace
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">{error}</p>
          <Button variant="primary" size="sm" className="mt-4" onClick={() => void refresh()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </Button>
        </div>
      ) : isLoading ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <LoadingState variant="skeleton" title="Loading shop moderation queue" rows={4} />
          </div>
          <LoadingState variant="skeleton" title="Loading moderation history" rows={3} />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ShopDirectoryPanel
              shops={filteredShops}
              stats={stats}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              onRequestModeration={(action) => {
                setSuccessMessage(null);
                setPendingAction(action);
              }}
            />
          </div>

          <div>
            <ModerationHistoryPanel logs={logs} />
          </div>
        </div>
      )}

      <ShopModerationModal
        pendingAction={pendingAction}
        onClose={() => setPendingAction(null)}
        onConfirm={handleConfirmModeration}
      />
    </DashboardLayout>
  );
}

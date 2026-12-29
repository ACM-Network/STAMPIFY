import { AlertCircle, Award, CreditCard, RefreshCw, ScanLine, Store } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { PageHeader } from '../../components/layout/PageHeader';
import { LoyaltyProgramManager } from '../../components/merchant/LoyaltyProgramManager';
import { MerchantQrTerminal } from '../../components/merchant/MerchantQrTerminal';
import { PilotRulesCard } from '../../components/merchant/PilotRulesCard';
import { ShopManagementCard } from '../../components/merchant/ShopManagementCard';
import { Button } from '../../components/ui/Button';
import { LoadingState } from '../../components/ui/LoadingState';
import { StatCard } from '../../components/ui/StatCard';
import { useMerchantWorkspace } from '../../hooks/useMerchantWorkspace';

const STATUS_DISPLAY: Record<string, string> = {
  pending: 'Pending',
  active: 'Approved',
  suspended: 'Suspended',
};

/**
 * Authenticated Merchant Dashboard connected to Supabase for shop registration,
 * loyalty programme management, and live QR stamp & reward redemption terminal.
 */
export function MerchantDashboardPage() {
  const workspace = useMerchantWorkspace();
  const {
    shops,
    selectedShop,
    setSelectedShopId,
    selectedShopPrograms,
    selectedShopLogs,
    totalActivePrograms,
    totalEnrolledCards,
    isLoading,
    isRefreshing,
    error,
    refresh,
    submitNewShop,
    saveShopEdits,
    submitNewProgram,
    saveProgramEdits,
    setProgramActive,
    submitProgramVersion,
  } = workspace;

  const shopStatusValue = selectedShop
    ? STATUS_DISPLAY[selectedShop.status] ?? selectedShop.status
    : 'Not Registered';

  return (
    <DashboardLayout role="merchant">
      <PageHeader
        title="Merchant Dashboard"
        description="Manage your shop, configure programmes, scan customer QR passes, and redeem rewards."
        badge="Merchant Portal"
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
        aria-label="Merchant overview metrics"
        className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Shop Status"
          value={isLoading ? '—' : shopStatusValue}
          description={selectedShop ? selectedShop.shop_name : 'No shop submitted yet'}
          statusLabel={selectedShop ? selectedShop.status : 'Setup needed'}
          icon={Store}
          loading={isLoading}
        />
        <StatCard
          label="Active Programmes"
          value={isLoading ? '—' : totalActivePrograms}
          description="Live loyalty offerings"
          statusLabel="Live"
          icon={Award}
          loading={isLoading}
        />
        <StatCard
          label="Enrolled Cards"
          value={isLoading ? '—' : totalEnrolledCards}
          description="Customer loyalty cards"
          statusLabel="Live"
          icon={CreditCard}
          loading={isLoading}
        />
        <StatCard
          label="QR Stamp Terminal"
          value={selectedShop?.status === 'active' ? 'Ready' : 'Pending Shop'}
          description="Camera scan & ₹350 check"
          statusLabel={selectedShop?.status === 'active' ? 'Live' : 'Locked'}
          icon={ScanLine}
        />
      </section>

      {error ? (
        <div
          role="alert"
          className="mb-6 flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-10 text-center shadow-xs"
        >
          <AlertCircle className="h-8 w-8 text-rose-600" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            Unable to load merchant workspace
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">{error}</p>
          <Button variant="primary" size="sm" className="mt-4" onClick={() => void refresh()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </Button>
        </div>
      ) : isLoading ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <LoadingState variant="skeleton" title="Loading shop profile" rows={3} />
            <LoadingState variant="skeleton" title="Loading loyalty programmes" rows={3} />
          </div>
          <LoadingState variant="spinner" title="Loading QR terminal" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <ShopManagementCard
              shops={shops}
              selectedShop={selectedShop}
              moderationLogs={selectedShopLogs}
              onSelectShop={setSelectedShopId}
              onCreateShop={submitNewShop}
              onUpdateShop={saveShopEdits}
            />

            <LoyaltyProgramManager
              shop={selectedShop}
              programs={selectedShopPrograms}
              onCreateProgram={submitNewProgram}
              onUpdateProgram={saveProgramEdits}
              onToggleActive={setProgramActive}
              onCreateVersion={submitProgramVersion}
            />
          </div>

          <div className="space-y-6">
            <MerchantQrTerminal onTransactionCompleted={refresh} />
            <PilotRulesCard />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

import { PageHeader } from '../../../components/layout/PageHeader';
import { LoyaltyProgramManager } from '../../../components/merchant/LoyaltyProgramManager';
import { LoadingState } from '../../../components/ui/LoadingState';
import { useMerchantPortal } from './MerchantPortalLayout';

/**
 * Dedicated Merchant Loyalty Programmes management page.
 */
export function MerchantProgrammesPage() {
  const { workspace } = useMerchantPortal();
  const {
    shops,
    selectedShop,
    setSelectedShopId,
    selectedShopPrograms,
    isLoading,
    submitNewProgram,
    saveProgramEdits,
    setProgramActive,
    submitProgramVersion,
  } = workspace;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loyalty Programmes"
        description="Create, edit, activate, and version your storefront's stamp programmes."
        badge={`${workspace.totalActivePrograms} Active`}
        actions={
          shops.length > 1 ? (
            <select
              aria-label="Select shop for programmes"
              value={selectedShop?.id ?? ''}
              onChange={(event) => setSelectedShopId(event.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-[#171923] focus:border-[#2457F5] focus:outline-none"
            >
              {shops.map((shop) => (
                <option key={shop.id} value={shop.id}>
                  {shop.shop_name}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />

      {isLoading ? (
        <LoadingState variant="skeleton" title="Loading loyalty programmes" rows={3} />
      ) : (
        <LoyaltyProgramManager
          shop={selectedShop}
          programs={selectedShopPrograms}
          onCreateProgram={submitNewProgram}
          onUpdateProgram={saveProgramEdits}
          onToggleActive={setProgramActive}
          onCreateVersion={submitProgramVersion}
        />
      )}
    </div>
  );
}

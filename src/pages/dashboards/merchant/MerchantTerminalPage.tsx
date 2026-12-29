import { PageHeader } from '../../../components/layout/PageHeader';
import { MerchantQrTerminal } from '../../../components/merchant/MerchantQrTerminal';
import { PilotRulesCard } from '../../../components/merchant/PilotRulesCard';
import { useMerchantPortal } from './MerchantPortalLayout';

/**
 * Dedicated Merchant QR Stamp & Reward Redemption Terminal workspace.
 * Preserves the existing MerchantQrScanner camera implementation untouched.
 */
export function MerchantTerminalPage() {
  const { workspace } = useMerchantPortal();

  return (
    <div className="space-y-6">
      <PageHeader
        title="QR Stamp Terminal"
        description="Scan a customer's single-use QR pass to award 1 garment stamp or validate a reward redemption."
        badge={workspace.selectedShop?.status === 'active' ? 'Ready' : 'Shop Pending'}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <MerchantQrTerminal onTransactionCompleted={workspace.refresh} />
        </div>
        <div>
          <PilotRulesCard />
        </div>
      </div>
    </div>
  );
}

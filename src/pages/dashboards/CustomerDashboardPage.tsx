import { Award, CreditCard, RefreshCw, Stamp, Store } from 'lucide-react';
import { CustomerWalletSection } from '../../components/customer/CustomerWalletSection';
import { ShopDiscoverySection } from '../../components/customer/ShopDiscoverySection';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { StatCard } from '../../components/ui/StatCard';
import { useCustomerWallet } from '../../hooks/useCustomerWallet';
import { useShopDiscovery } from '../../hooks/useShopDiscovery';

/**
 * Authenticated customer dashboard featuring loyalty card wallet, single-use QR pass,
 * and live local shop discovery.
 */
export function CustomerDashboardPage() {
  const wallet = useCustomerWallet();
  const discovery = useShopDiscovery();

  const isRefreshing = wallet.isLoading || wallet.isRefreshing || discovery.isLoading;

  async function handleRefreshAll() {
    await Promise.all([wallet.refresh(), discovery.refresh()]);
  }

  return (
    <DashboardLayout role="customer">
      <PageHeader
        title="Customer Loyalty Wallet"
        description="Join local shops, generate single-use QR passes, track stamp progress, and unlock rewards."
        badge="Customer Portal"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleRefreshAll()}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      <section
        aria-label="Customer loyalty overview"
        className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="My Stamp Cards"
          value={wallet.isLoading ? '—' : wallet.cards.length}
          description="Enrolled shop programmes"
          statusLabel="Live"
          icon={CreditCard}
          loading={wallet.isLoading}
        />
        <StatCard
          label="Active Stamps"
          value={wallet.isLoading ? '—' : wallet.totalStamps}
          description="Current stamp balance"
          statusLabel="Live"
          icon={Stamp}
          loading={wallet.isLoading}
        />
        <StatCard
          label="Rewards Ready"
          value={wallet.isLoading ? '—' : wallet.readyRewardsCount}
          description="Eligible for redemption"
          statusLabel={wallet.readyRewardsCount > 0 ? 'Unlocked' : 'Live'}
          icon={Award}
          loading={wallet.isLoading}
        />
        <StatCard
          label="Participating Shops"
          value={discovery.isLoading ? '—' : discovery.shops.length}
          description={`${discovery.totalActivePrograms} active programmes`}
          statusLabel="Live"
          icon={Store}
          loading={discovery.isLoading}
        />
      </section>

      <div className="space-y-10">
        <CustomerWalletSection wallet={wallet} />

        <div className="border-t border-slate-200/80 pt-8">
          <div className="mb-5">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Discover Local Shops
            </h2>
            <p className="text-xs text-slate-500">
              Browse active shops and join a loyalty programme to create your digital stamp card.
            </p>
          </div>
          <ShopDiscoverySection
            discovery={discovery}
            enrolledProgramIds={wallet.enrolledProgramIds}
            onEnroll={wallet.enroll}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}

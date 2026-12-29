import { ShopDirectoryPanel } from '../../../components/admin/ShopDirectoryPanel';
import { PageHeader } from '../../../components/layout/PageHeader';
import { LoadingState } from '../../../components/ui/LoadingState';
import { useAdminPortal } from './AdminPortalLayout';

/**
 * Admin Shop Management directory page.
 */
export function AdminShopsPage() {
  const { workspace, requestModeration } = useAdminPortal();
  const {
    filteredShops,
    stats,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    isLoading,
  } = workspace;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shop Management"
        description="Inspect all participating shops, search by owner or category, and manage storefront status."
        badge={`${stats.totalShops} Shops`}
      />

      {isLoading ? (
        <LoadingState variant="skeleton" title="Loading shop directory" rows={4} />
      ) : (
        <ShopDirectoryPanel
          shops={filteredShops}
          stats={stats}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onRequestModeration={requestModeration}
        />
      )}
    </div>
  );
}

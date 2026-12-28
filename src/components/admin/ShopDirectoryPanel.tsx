import {
  Award,
  CheckCircle2,
  CreditCard,
  MapPin,
  Search,
  ShieldAlert,
  Store,
  User,
  X,
} from 'lucide-react';
import type { AdminShopFilter } from '../../hooks/useAdminWorkspace';
import type { AdminShopRecord, AdminWorkspaceStats } from '../../services/adminModeration';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { ShopStatusBadge } from '../merchant/ShopStatusBadge';
import type { PendingModerationAction } from './ShopModerationModal';

interface ShopDirectoryPanelProps {
  shops: AdminShopRecord[];
  stats: AdminWorkspaceStats;
  statusFilter: AdminShopFilter;
  onStatusFilterChange: (filter: AdminShopFilter) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onRequestModeration: (action: PendingModerationAction) => void;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

/**
 * Displays the admin shop review queue and full shop directory with moderation actions.
 */
export function ShopDirectoryPanel({
  shops,
  stats,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchQueryChange,
  onRequestModeration,
}: ShopDirectoryPanelProps) {
  const filterTabs: Array<{ key: AdminShopFilter; label: string; count: number }> = [
    { key: 'pending', label: 'Pending Queue', count: stats.pendingShops },
    { key: 'active', label: 'Approved', count: stats.activeShops },
    { key: 'suspended', label: 'Suspended', count: stats.suspendedShops },
    { key: 'all', label: 'All Shops', count: stats.totalShops },
  ];

  return (
    <section
      id="shop-moderation"
      aria-label="Shop approval queue and directory"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Shop Moderation &amp; Directory
              </h2>
              <p className="text-xs text-slate-500">
                Review merchant storefront submissions and manage approval status via secure RPC.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {filterTabs.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onStatusFilterChange(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums ${
                      active ? 'bg-emerald-700 text-emerald-50' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => onSearchQueryChange(event.target.value)}
              placeholder="Search shop, category, owner..."
              aria-label="Search shops in moderation directory"
              className="block w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {shops.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={Store}
            badge={statusFilter === 'pending' ? 'Queue Clear' : 'No Results'}
            title={
              statusFilter === 'pending' && !searchQuery
                ? 'No shops awaiting approval'
                : 'No shops match the current filter'
            }
            description={
              statusFilter === 'pending' && !searchQuery
                ? 'All merchant shop applications have been reviewed. Switch tabs to inspect approved or suspended storefronts.'
                : 'Try switching status tabs or clearing your search query.'
            }
            action={
              statusFilter !== 'all' || searchQuery ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onStatusFilterChange('all');
                    onSearchQueryChange('');
                  }}
                >
                  Show all shops
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {shops.map((shop) => (
            <article
              key={shop.id}
              className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 transition-colors hover:border-slate-300/80"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-base font-semibold text-slate-900">{shop.shop_name}</h3>
                    <ShopStatusBadge status={shop.status} />
                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {shop.category}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-600">
                    {shop.description?.trim() || 'No shop description provided.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-slate-400" />
                      Merchant:{' '}
                      <strong className="font-medium text-slate-800">{shop.ownerName}</strong>
                      {shop.ownerRole ? (
                        <span className="rounded bg-slate-200/70 px-1.5 py-0.2 text-[10px] font-semibold uppercase text-slate-600">
                          {shop.ownerRole}
                        </span>
                      ) : null}
                    </span>

                    {shop.address?.trim() ? (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {shop.address}
                      </span>
                    ) : null}

                    <span className="inline-flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5 text-slate-400" />
                      {shop.activeProgramCount}/{shop.programCount} active programmes
                    </span>

                    <span className="inline-flex items-center gap-1.5">
                      <CreditCard className="h-3.5 w-3.5 text-slate-400" />
                      {shop.enrolledCardCount}{' '}
                      {shop.enrolledCardCount === 1 ? 'card' : 'cards'}
                    </span>

                    <span className="text-slate-400">
                      Submitted {formatDate(shop.created_at)}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                  {shop.status !== 'active' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        onRequestModeration({ shop, targetStatus: 'active' })
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {shop.status === 'suspended' ? 'Reactivate' : 'Approve Shop'}
                    </Button>
                  ) : null}

                  {shop.status !== 'suspended' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        onRequestModeration({ shop, targetStatus: 'suspended' })
                      }
                      className="border-rose-200 text-rose-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Suspend
                    </Button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

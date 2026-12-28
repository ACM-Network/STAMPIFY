import { useState } from 'react';
import { AlertCircle, Compass, RefreshCw, Search, Store, X } from 'lucide-react';
import type { UseShopDiscoveryResult } from '../../hooks/useShopDiscovery';
import type { DiscoverableShop } from '../../services/shopDiscovery';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { LoadingState } from '../ui/LoadingState';
import { ShopCard } from './ShopCard';
import { ShopDetailModal } from './ShopDetailModal';

interface ShopDiscoverySectionProps {
  discovery: UseShopDiscoveryResult;
  enrolledProgramIds?: Set<string>;
  onEnroll?: (programId: string) => Promise<void>;
}

/**
 * Interactive local shop discovery section with search, category filter,
 * loading/error/empty states, and shop detail modal.
 */
export function ShopDiscoverySection({
  discovery,
  enrolledProgramIds,
  onEnroll,
}: ShopDiscoverySectionProps) {
  const [selectedShop, setSelectedShop] = useState<DiscoverableShop | null>(null);

  const {
    shops,
    filteredShops,
    categories,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    isLoading,
    error,
    programsWarning,
    refresh,
    clearFilters,
  } = discovery;

  const hasActiveFilter = searchQuery.trim().length > 0 || selectedCategory !== 'All';

  return (
    <section id="discover-shops" aria-label="Discover participating local shops" className="space-y-5">
      {/* Search and Category Controls */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search local shops by name..."
              aria-label="Search shops by name"
              className="block w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Clear search query"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {isLoading
                ? 'Loading...'
                : `${filteredShops.length} of ${shops.length} ${shops.length === 1 ? 'shop' : 'shops'}`}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
              disabled={isLoading}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Category filter pills */}
        {categories.length > 0 ? (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                selectedCategory === 'All'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              All categories
            </button>
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  selectedCategory === category
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Non-fatal RLS warning if programs could not be read */}
      {programsWarning ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{programsWarning}</span>
        </div>
      ) : null}

      {/* Main content states */}
      {isLoading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <LoadingState
              key={index}
              variant="skeleton"
              title="Loading participating shops"
              rows={2}
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-12 text-center shadow-xs"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            Unable to load participating shops
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-slate-500">{error}</p>
          <Button variant="primary" size="sm" className="mt-5" onClick={() => void refresh()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </Button>
        </div>
      ) : shops.length === 0 ? (
        <EmptyState
          icon={Store}
          badge="Live Directory"
          title="No participating shops available yet"
          description="Active local shops approved on STAMPIFY will appear here as soon as merchants launch their programs."
          action={
            <Button variant="outline" size="sm" onClick={() => void refresh()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Check again
            </Button>
          }
        />
      ) : filteredShops.length === 0 && hasActiveFilter ? (
        <EmptyState
          icon={Compass}
          badge="No Matches"
          title="No shops match your search or category"
          description="Try a different shop name or reset your category filter to view all active shops."
          action={
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredShops.map((shop) => (
            <ShopCard key={shop.id} shop={shop} onSelect={setSelectedShop} />
          ))}
        </div>
      )}

      <ShopDetailModal
        shop={selectedShop}
        onClose={() => setSelectedShop(null)}
        enrolledProgramIds={enrolledProgramIds}
        onEnroll={onEnroll}
      />
    </section>
  );
}

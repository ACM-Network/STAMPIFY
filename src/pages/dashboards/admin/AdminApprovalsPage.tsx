import { useState } from 'react';
import { CheckCircle2, Clock, ShieldAlert, Store, User } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { ShopStatusBadge } from '../../../components/merchant/ShopStatusBadge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingState } from '../../../components/ui/LoadingState';
import type { ShopStatus } from '../../../types/database';
import { useAdminPortal } from './AdminPortalLayout';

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
 * Dedicated Admin Approvals queue segmented into Pending, Approved, and Suspended/Rejected shops.
 */
export function AdminApprovalsPage() {
  const { workspace, requestModeration } = useAdminPortal();
  const { shops, stats, isLoading } = workspace;

  const [activeBucket, setActiveBucket] = useState<ShopStatus>('pending');

  const bucketShops = shops.filter((shop) => shop.status === activeBucket);

  const buckets: Array<{ key: ShopStatus; label: string; count: number }> = [
    { key: 'pending', label: 'Pending Approval', count: stats.pendingShops },
    { key: 'active', label: 'Approved Shops', count: stats.activeShops },
    { key: 'suspended', label: 'Rejected / Suspended', count: stats.suspendedShops },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shop Approvals"
        description="Review merchant storefront applications, approve eligible shops, or suspend/reject non-compliant entries."
        badge={`${stats.pendingShops} Pending`}
      />

      <div className="flex flex-wrap items-center gap-2">
        {buckets.map((bucket) => {
          const active = activeBucket === bucket.key;
          return (
            <button
              key={bucket.key}
              type="button"
              onClick={() => setActiveBucket(bucket.key)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#2457F5] text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-[#F5F7FC] hover:text-[#171923]'
              }`}
            >
              <span>{bucket.label}</span>
              <span
                className={`rounded-full px-2 py-0.2 text-[11px] tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {bucket.count}
              </span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <LoadingState variant="skeleton" title="Loading approval queue" rows={3} />
      ) : bucketShops.length === 0 ? (
        <EmptyState
          icon={activeBucket === 'pending' ? Clock : Store}
          badge={activeBucket === 'pending' ? 'Queue Clear' : 'Empty'}
          title={
            activeBucket === 'pending'
              ? 'No shops awaiting approval'
              : activeBucket === 'active'
                ? 'No approved shops yet'
                : 'No rejected or suspended shops'
          }
          description={
            activeBucket === 'pending'
              ? 'All incoming merchant storefront applications have been processed.'
              : 'Switch approval tabs above to inspect other shop statuses.'
          }
        />
      ) : (
        <div className="space-y-4">
          {bucketShops.map((shop) => (
            <article
              key={shop.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-semibold text-[#171923]">{shop.shop_name}</h2>
                    <ShopStatusBadge status={shop.status} />
                    <span className="rounded-full border border-[#2457F5]/20 bg-[#eef2ff] px-2.5 py-0.5 text-[11px] font-medium text-[#2457F5]">
                      {shop.category}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600">
                    {shop.description?.trim() || 'No shop description provided.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-slate-400" />
                      Owner: <strong className="text-[#171923]">{shop.ownerName}</strong>
                    </span>
                    {shop.address?.trim() ? <span>Address: {shop.address}</span> : null}
                    <span>Submitted {formatDate(shop.created_at)}</span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {shop.status !== 'active' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => requestModeration({ shop, targetStatus: 'active' })}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {shop.status === 'suspended' ? 'Reactivate Shop' : 'Approve Shop'}
                    </Button>
                  ) : null}

                  {shop.status !== 'suspended' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => requestModeration({ shop, targetStatus: 'suspended' })}
                      className="border-rose-200 text-rose-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {shop.status === 'pending' ? 'Reject / Suspend' : 'Suspend Shop'}
                    </Button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

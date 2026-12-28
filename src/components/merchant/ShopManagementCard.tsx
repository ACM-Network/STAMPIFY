import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  Store,
  X,
} from 'lucide-react';
import {
  validateOptionalHttpUrl,
  type ShopFormInput,
} from '../../services/merchantWorkspace';
import type { Shop, ShopModerationLog } from '../../types/database';
import { Button } from '../ui/Button';
import { ShopStatusBadge } from './ShopStatusBadge';

interface ShopManagementCardProps {
  shops: Shop[];
  selectedShop: Shop | null;
  moderationLogs: ShopModerationLog[];
  onSelectShop: (shopId: string) => void;
  onCreateShop: (input: ShopFormInput) => Promise<Shop>;
  onUpdateShop: (shopId: string, input: ShopFormInput) => Promise<Shop>;
}

const EMPTY_FORM: ShopFormInput = {
  shopName: '',
  category: '',
  description: '',
  address: '',
  logoUrl: '',
};

function shopToForm(shop: Shop): ShopFormInput {
  return {
    shopName: shop.shop_name,
    category: shop.category,
    description: shop.description ?? '',
    address: shop.address ?? '',
    logoUrl: shop.logo_url ?? '',
  };
}

function validateShopInput(input: ShopFormInput): string | null {
  const nameLen = input.shopName.trim().length;
  if (nameLen < 2 || nameLen > 120) {
    return 'Shop name must be between 2 and 120 characters.';
  }

  const catLen = input.category.trim().length;
  if (catLen < 2 || catLen > 60) {
    return 'Category must be between 2 and 60 characters.';
  }

  return validateOptionalHttpUrl(input.logoUrl);
}

/**
 * Allows merchants to register a shop (always submitted as `pending`), view approval status,
 * inspect moderation history, and edit non-suspended shop details.
 */
export function ShopManagementCard({
  shops,
  selectedShop,
  moderationLogs,
  onSelectShop,
  onCreateShop,
  onUpdateShop,
}: ShopManagementCardProps) {
  const [mode, setMode] = useState<'view' | 'create' | 'edit'>(
    shops.length === 0 ? 'create' : 'view',
  );
  const [form, setForm] = useState<ShopFormInput>(
    selectedShop ? shopToForm(selectedShop) : EMPTY_FORM,
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (shops.length === 0) {
      setMode('create');
      setForm(EMPTY_FORM);
    } else if (mode === 'create' && selectedShop) {
      // Keep create mode only if user explicitly opened it
    } else if (selectedShop && mode !== 'create') {
      setForm(shopToForm(selectedShop));
    }
  }, [mode, selectedShop, shops.length]);

  function openCreateMode() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setForm(EMPTY_FORM);
    setMode('create');
  }

  function openEditMode() {
    if (!selectedShop) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setForm(shopToForm(selectedShop));
    setMode('edit');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const validationError = validateShopInput(form);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'create') {
        await onCreateShop(form);
        setMode('view');
        setSuccessMessage(
          'Shop submitted with status "Pending Approval". An administrator must approve your shop before it goes live.',
        );
      } else if (mode === 'edit' && selectedShop) {
        await onUpdateShop(selectedShop.id, form);
        setMode('view');
        setSuccessMessage('Shop details updated successfully.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save shop details.');
    } finally {
      setSubmitting(false);
    }
  }

  const latestLog = moderationLogs[0] ?? null;

  return (
    <section
      id="shop-profile"
      aria-label="Shop management"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Shop Profile &amp; Approval</h2>
            <p className="text-xs text-slate-500">
              Register your storefront for admin review and manage public shop details.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shops.length > 1 && mode === 'view' ? (
            <select
              aria-label="Select shop"
              value={selectedShop?.id ?? ''}
              onChange={(event) => onSelectShop(event.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
            >
              {shops.map((shop) => (
                <option key={shop.id} value={shop.id}>
                  {shop.shop_name}
                </option>
              ))}
            </select>
          ) : null}

          {mode === 'view' && selectedShop ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={openEditMode}
                disabled={selectedShop.status === 'suspended'}
                title={
                  selectedShop.status === 'suspended'
                    ? 'Suspended shops cannot be edited by owners'
                    : undefined
                }
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Shop
              </Button>
              <Button variant="secondary" size="sm" onClick={openCreateMode}>
                <Plus className="h-3.5 w-3.5" />
                New Shop
              </Button>
            </>
          ) : null}

          {mode !== 'view' && shops.length > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setErrorMessage(null);
                setMode('view');
              }}
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </Button>
          ) : null}
        </div>
      </div>

      {successMessage ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {mode === 'view' && selectedShop ? (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-base font-semibold text-slate-900">{selectedShop.shop_name}</h3>
                <ShopStatusBadge status={selectedShop.status} />
              </div>
              <p className="text-xs font-medium text-emerald-700">{selectedShop.category}</p>
              <p className="mt-1 text-sm text-slate-600">
                {selectedShop.description?.trim() || 'No description added yet.'}
              </p>
              {selectedShop.address?.trim() ? (
                <p className="flex items-center gap-1.5 pt-1 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {selectedShop.address}
                </p>
              ) : null}
            </div>
          </div>

          {selectedShop.status === 'pending' ? (
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-amber-900">
              <strong>Awaiting Admin Approval:</strong> Your shop is submitted as{' '}
              <code>pending</code>. Merchants cannot self-approve shops. Once an administrator
              approves your shop, it becomes visible in customer discovery and eligible for loyalty
              programmes.
            </div>
          ) : selectedShop.status === 'suspended' ? (
            <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-3.5 text-xs leading-relaxed text-rose-900">
              <strong>Shop Suspended / Rejected:</strong> This shop is currently{' '}
              <code>suspended</code> and hidden from customers. Shop edits and loyalty programme
              modifications are disabled.
              {latestLog?.reason ? ` Note: ${latestLog.reason}` : ''}
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 text-xs leading-relaxed text-emerald-900">
              <strong>Approved &amp; Active:</strong> Your shop is live in the STAMPIFY directory and
              ready for loyalty programme management.
              {latestLog?.reason ? ` (${latestLog.reason})` : ''}
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="shop-name" className="block text-xs font-medium text-slate-700">
                Shop name <span className="text-rose-500">*</span>
              </label>
              <input
                id="shop-name"
                type="text"
                required
                maxLength={120}
                value={form.shopName}
                onChange={(event) => setForm((prev) => ({ ...prev, shopName: event.target.value }))}
                placeholder="e.g. Fine Stitch Tailoring Studio"
                disabled={submitting}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label htmlFor="shop-category" className="block text-xs font-medium text-slate-700">
                Category <span className="text-rose-500">*</span>
              </label>
              <input
                id="shop-category"
                type="text"
                required
                maxLength={60}
                value={form.category}
                onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))}
                placeholder="e.g. Tailoring & Alterations"
                disabled={submitting}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="shop-description" className="block text-xs font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="shop-description"
              rows={3}
              value={form.description}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, description: event.target.value }))
              }
              placeholder="Describe your shop, services, and what customers can earn stamps on..."
              disabled={submitting}
              className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="shop-address" className="block text-xs font-medium text-slate-700">
                Address
              </label>
              <input
                id="shop-address"
                type="text"
                value={form.address}
                onChange={(event) => setForm((prev) => ({ ...prev, address: event.target.value }))}
                placeholder="e.g. 24 MG Road, Ground Floor"
                disabled={submitting}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label htmlFor="shop-logo-url" className="block text-xs font-medium text-slate-700">
                Logo URL (optional)
              </label>
              <input
                id="shop-logo-url"
                type="url"
                value={form.logoUrl}
                onChange={(event) => setForm((prev) => ({ ...prev, logoUrl: event.target.value }))}
                placeholder="https://example.com/logo.png"
                disabled={submitting}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <span className="text-xs text-slate-500">
              {mode === 'create'
                ? 'New shops are submitted with status "pending" for admin verification.'
                : 'Changes update your shop profile immediately.'}
            </span>
            <Button type="submit" disabled={submitting} size="md">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : mode === 'create' ? (
                'Register Shop (Pending Approval)'
              ) : (
                'Save Shop Changes'
              )}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

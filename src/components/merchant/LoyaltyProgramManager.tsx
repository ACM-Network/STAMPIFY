import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Edit3,
  Gift,
  GitBranch,
  Loader2,
  Lock,
  Plus,
  Sparkles,
  Stamp,
  X,
} from 'lucide-react';
import {
  PILOT_PROGRAM_DEFAULTS,
  type CreateProgramVersionInput,
  type LoyaltyProgramFormInput,
  type MerchantProgramItem,
} from '../../services/merchantWorkspace';
import type { Shop } from '../../types/database';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

interface LoyaltyProgramManagerProps {
  shop: Shop | null;
  programs: MerchantProgramItem[];
  onCreateProgram: (input: LoyaltyProgramFormInput) => Promise<void>;
  onUpdateProgram: (
    programId: string,
    input: Omit<LoyaltyProgramFormInput, 'shopId'> & { isActive: boolean },
  ) => Promise<void>;
  onToggleActive: (programId: string, isActive: boolean) => Promise<void>;
  onCreateVersion: (input: CreateProgramVersionInput) => Promise<void>;
}

interface ProgramDraftState {
  programName: string;
  description: string;
  stampsRequired: string;
  rewardTitle: string;
  rewardDescription: string;
  isActive: boolean;
  deactivatePrevious: boolean;
}

const EMPTY_DRAFT: ProgramDraftState = {
  programName: '',
  description: '',
  stampsRequired: '5',
  rewardTitle: '',
  rewardDescription: '',
  isActive: true,
  deactivatePrevious: true,
};

function validateProgramDraft(draft: ProgramDraftState): {
  error: string | null;
  stampsRequired: number;
} {
  const nameLen = draft.programName.trim().length;
  if (nameLen < 2 || nameLen > 120) {
    return {
      error: 'Programme name must be between 2 and 120 characters.',
      stampsRequired: 0,
    };
  }

  const stamps = Number(draft.stampsRequired);
  if (!Number.isInteger(stamps) || stamps < 1 || stamps > 100) {
    return {
      error: 'Stamps required must be a whole number between 1 and 100.',
      stampsRequired: 0,
    };
  }

  const rewardLen = draft.rewardTitle.trim().length;
  if (rewardLen < 2 || rewardLen > 120) {
    return {
      error: 'Reward title must be between 2 and 120 characters.',
      stampsRequired: 0,
    };
  }

  return { error: null, stampsRequired: stamps };
}

function mapProgramError(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Unable to save loyalty programme.';
  if (raw.toLowerCase().includes('stamps_required')) {
    return 'Stamp threshold cannot be changed after customers have joined this programme. Create a new programme version instead.';
  }
  if (raw.toLowerCase().includes('already been superseded')) {
    return 'This programme version has already been superseded. Create a new version from the latest version instead.';
  }
  return raw;
}

/**
 * Manages loyalty programmes and versioned updates for a merchant's approved shop.
 */
export function LoyaltyProgramManager({
  shop,
  programs,
  onCreateProgram,
  onUpdateProgram,
  onToggleActive,
  onCreateVersion,
}: LoyaltyProgramManagerProps) {
  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit' | 'version'>('closed');
  const [targetProgram, setTargetProgram] = useState<MerchantProgramItem | null>(null);
  const [draft, setDraft] = useState<ProgramDraftState>(EMPTY_DRAFT);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isShopApproved = shop?.status === 'active';
  const isShopSuspended = shop?.status === 'suspended';

  function openCreateForm() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setTargetProgram(null);
    setDraft(EMPTY_DRAFT);
    setFormMode('create');
  }

  function applyPilotDefaults() {
    setDraft((prev) => ({
      ...prev,
      programName: PILOT_PROGRAM_DEFAULTS.programName,
      description: PILOT_PROGRAM_DEFAULTS.description,
      stampsRequired: String(PILOT_PROGRAM_DEFAULTS.stampsRequired),
      rewardTitle: PILOT_PROGRAM_DEFAULTS.rewardTitle,
      rewardDescription: PILOT_PROGRAM_DEFAULTS.rewardDescription,
    }));
  }

  function openEditForm(program: MerchantProgramItem) {
    setErrorMessage(null);
    setSuccessMessage(null);
    setTargetProgram(program);
    setDraft({
      programName: program.program_name,
      description: program.description ?? '',
      stampsRequired: String(program.stamps_required),
      rewardTitle: program.reward_title,
      rewardDescription: program.reward_description ?? '',
      isActive: program.is_active,
      deactivatePrevious: true,
    });
    setFormMode('edit');
  }

  function openVersionForm(program: MerchantProgramItem) {
    setErrorMessage(null);
    setSuccessMessage(null);
    setTargetProgram(program);
    setDraft({
      programName: program.program_name,
      description: program.description ?? '',
      stampsRequired: String(program.stamps_required),
      rewardTitle: program.reward_title,
      rewardDescription: program.reward_description ?? '',
      isActive: true,
      deactivatePrevious: true,
    });
    setFormMode('version');
  }

  function closeForm() {
    setErrorMessage(null);
    setTargetProgram(null);
    setFormMode('closed');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!shop) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    const validation = validateProgramDraft(draft);
    if (validation.error) {
      setErrorMessage(validation.error);
      return;
    }

    setSubmitting(true);
    try {
      if (formMode === 'create') {
        await onCreateProgram({
          shopId: shop.id,
          programName: draft.programName,
          description: draft.description,
          stampsRequired: validation.stampsRequired,
          rewardTitle: draft.rewardTitle,
          rewardDescription: draft.rewardDescription,
        });
        setSuccessMessage('Loyalty programme created and activated for your shop.');
      } else if (formMode === 'edit' && targetProgram) {
        await onUpdateProgram(targetProgram.id, {
          programName: draft.programName,
          description: draft.description,
          stampsRequired:
            targetProgram.enrolledCardCount > 0
              ? targetProgram.stamps_required
              : validation.stampsRequired,
          rewardTitle: draft.rewardTitle,
          rewardDescription: draft.rewardDescription,
          isActive: draft.isActive,
        });
        setSuccessMessage('Loyalty programme updated successfully.');
      } else if (formMode === 'version' && targetProgram) {
        await onCreateVersion({
          sourceProgramId: targetProgram.id,
          programName: draft.programName,
          description: draft.description,
          stampsRequired: validation.stampsRequired,
          rewardTitle: draft.rewardTitle,
          rewardDescription: draft.rewardDescription,
          deactivatePrevious: draft.deactivatePrevious,
        });
        setSuccessMessage(`Created new version v${targetProgram.version + 1} of your programme.`);
      }

      closeForm();
    } catch (err) {
      setErrorMessage(mapProgramError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(program: MerchantProgramItem) {
    setErrorMessage(null);
    setSuccessMessage(null);
    setTogglingId(program.id);
    try {
      await onToggleActive(program.id, !program.is_active);
      setSuccessMessage(
        `${program.program_name} (v${program.version}) is now ${!program.is_active ? 'active' : 'inactive'}.`,
      );
    } catch (err) {
      setErrorMessage(mapProgramError(err));
    } finally {
      setTogglingId(null);
    }
  }

  const thresholdLocked = formMode === 'edit' && (targetProgram?.enrolledCardCount ?? 0) > 0;

  return (
    <section
      id="loyalty-programs"
      aria-label="Loyalty programme management"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Loyalty Programmes</h2>
            <p className="text-xs text-slate-500">
              Create and version digital stamp programmes for your approved shop.
            </p>
          </div>
        </div>

        {isShopApproved && formMode === 'closed' ? (
          <Button variant="primary" size="sm" onClick={openCreateForm}>
            <Plus className="h-3.5 w-3.5" />
            Create Programme
          </Button>
        ) : null}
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

      {!shop ? (
        <div className="mt-5">
          <EmptyState
            icon={Award}
            badge="Step 1 Required"
            title="Register your shop first"
            description="Submit your shop profile above. Once approved by an administrator, you can launch your loyalty programme here."
          />
        </div>
      ) : !isShopApproved ? (
        <div className="mt-5">
          <EmptyState
            icon={Lock}
            badge={shop.status === 'pending' ? 'Approval Pending' : 'Shop Suspended'}
            title={
              shop.status === 'pending'
                ? 'Programme creation unlocks after shop approval'
                : 'Programme management unavailable for suspended shops'
            }
            description={
              shop.status === 'pending'
                ? 'Your shop is awaiting admin verification. Once approved to Active status, you can create and publish loyalty programmes here.'
                : 'Suspended shops cannot create or modify loyalty programmes.'
            }
          />
        </div>
      ) : null}

      {/* Create / Edit / Version Form */}
      {shop && isShopApproved && formMode !== 'closed' ? (
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="mt-5 rounded-2xl border border-emerald-200/80 bg-emerald-50/30 p-4 sm:p-5"
          noValidate
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {formMode === 'create'
                  ? 'Create Loyalty Programme'
                  : formMode === 'edit'
                    ? `Edit ${targetProgram?.program_name} (v${targetProgram?.version})`
                    : `Create New Version from v${targetProgram?.version}`}
              </h3>
              <p className="text-xs text-slate-500">
                {formMode === 'version'
                  ? `Creates v${(targetProgram?.version ?? 1) + 1} linked to "${targetProgram?.program_name}" without affecting existing customer cards.`
                  : 'Configure stamp threshold and reward details.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {formMode === 'create' ? (
                <Button type="button" variant="secondary" size="sm" onClick={applyPilotDefaults}>
                  <Sparkles className="h-3.5 w-3.5" />
                  Apply Pilot Rules
                </Button>
              ) : null}
              <Button type="button" variant="ghost" size="sm" onClick={closeForm}>
                <X className="h-3.5 w-3.5" />
                Cancel
              </Button>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="prog-name" className="block text-xs font-medium text-slate-700">
                  Programme name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="prog-name"
                  type="text"
                  required
                  maxLength={120}
                  value={draft.programName}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, programName: event.target.value }))
                  }
                  placeholder="e.g. Stitch & Save Pilot"
                  disabled={submitting}
                  className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label htmlFor="prog-stamps" className="block text-xs font-medium text-slate-700">
                  Stamps required <span className="text-rose-500">*</span>
                </label>
                <input
                  id="prog-stamps"
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={draft.stampsRequired}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, stampsRequired: event.target.value }))
                  }
                  disabled={submitting || thresholdLocked}
                  className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
                {thresholdLocked ? (
                  <p className="mt-1 text-[11px] text-amber-700">
                    Locked because customers already joined. Use &ldquo;New Version&rdquo; to
                    change stamps required.
                  </p>
                ) : null}
              </div>
            </div>

            <div>
              <label htmlFor="prog-desc" className="block text-xs font-medium text-slate-700">
                Programme description
              </label>
              <textarea
                id="prog-desc"
                rows={2}
                value={draft.description}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, description: event.target.value }))
                }
                placeholder="Qualifying conditions for earning stamps..."
                disabled={submitting}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label htmlFor="prog-reward-title" className="block text-xs font-medium text-slate-700">
                Reward title <span className="text-rose-500">*</span>
              </label>
              <input
                id="prog-reward-title"
                type="text"
                required
                maxLength={120}
                value={draft.rewardTitle}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, rewardTitle: event.target.value }))
                }
                placeholder="e.g. 50% discount on one qualifying garment"
                disabled={submitting}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label htmlFor="prog-reward-desc" className="block text-xs font-medium text-slate-700">
                Reward details &amp; conditions
              </label>
              <textarea
                id="prog-reward-desc"
                rows={2}
                value={draft.rewardDescription}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, rewardDescription: event.target.value }))
                }
                placeholder="e.g. Minimum regular stitching price: ₹350. Discount applies to one garment only."
                disabled={submitting}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            {formMode === 'version' ? (
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.deactivatePrevious}
                  onChange={(event) =>
                    setDraft((prev) => ({ ...prev, deactivatePrevious: event.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                Deactivate v{targetProgram?.version} when publishing v
                {(targetProgram?.version ?? 1) + 1}
              </label>
            ) : null}

            <div className="flex justify-end gap-2 border-t border-emerald-100 pt-3">
              <Button type="submit" disabled={submitting} size="md">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : formMode === 'create' ? (
                  'Publish Programme'
                ) : formMode === 'edit' ? (
                  'Save Programme Changes'
                ) : (
                  `Publish Version v${(targetProgram?.version ?? 1) + 1}`
                )}
              </Button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Programmes List */}
      {shop && isShopApproved ? (
        programs.length === 0 && formMode === 'closed' ? (
          <div className="mt-5">
            <EmptyState
              icon={Stamp}
              badge="Ready to Launch"
              title="No loyalty programmes created yet"
              description="Create your shop's first digital stamp programme using the approved pilot template or custom settings."
              action={
                <Button variant="primary" size="sm" onClick={openCreateForm}>
                  <Plus className="h-4 w-4" />
                  Create First Programme
                </Button>
              }
            />
          </div>
        ) : programs.length > 0 ? (
          <div className="mt-5 space-y-3.5">
            {programs.map((program) => {
              const canCreateVersion = !program.isSuperseded && !isShopSuspended;

              return (
                <article
                  key={program.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 transition-colors hover:border-slate-300/80"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {program.program_name}
                        </h3>
                        <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          v{program.version}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            program.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {program.is_active ? 'Active' : 'Inactive'}
                        </span>
                        {program.enrolledCardCount > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                            <Lock className="h-3 w-3" />
                            {program.enrolledCardCount}{' '}
                            {program.enrolledCardCount === 1 ? 'card' : 'cards'} &bull; Threshold
                            locked
                          </span>
                        ) : null}
                        {program.isSuperseded ? (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                            Superseded
                          </span>
                        ) : null}
                      </div>

                      {program.description?.trim() ? (
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {program.description}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditForm(program)}
                        disabled={isShopSuspended}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>

                      {canCreateVersion ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openVersionForm(program)}
                        >
                          <GitBranch className="h-3.5 w-3.5" />
                          New Version
                        </Button>
                      ) : null}

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleToggle(program)}
                        disabled={togglingId === program.id || isShopSuspended}
                      >
                        {togglingId === program.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : program.is_active ? (
                          'Deactivate'
                        ) : (
                          'Activate'
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3 sm:grid-cols-3">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                        Stamp Goal
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900 tabular-nums">
                        <Stamp className="h-4 w-4 text-emerald-600" />
                        {program.stamps_required}{' '}
                        {program.stamps_required === 1 ? 'stamp' : 'stamps'}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                        Reward
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
                        <Gift className="h-4 w-4 shrink-0 text-emerald-600" />
                        {program.reward_title}
                      </p>
                      {program.reward_description?.trim() ? (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {program.reward_description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null
      ) : null}
    </section>
  );
}

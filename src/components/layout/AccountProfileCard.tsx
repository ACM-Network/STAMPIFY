import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2, LogOut, Save, ShieldCheck, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { requireSupabaseClient } from '../../lib/supabase';
import { Button } from '../ui/Button';

/**
 * Shared profile management card updating `profiles.full_name` under RLS.
 */
export function AccountProfileCard() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile, signOut } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
  }, [profile?.full_name]);

  async function handleSaveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmed = fullName.trim();
    if (trimmed.length < 2 || trimmed.length > 120) {
      setErrorMessage('Full name must be between 2 and 120 characters.');
      return;
    }

    setSaving(true);
    try {
      const supabase = requireSupabaseClient();
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: trimmed })
        .eq('id', user.id);

      if (error) {
        throw new Error(error.message || 'Unable to update profile name.');
      }

      await refreshProfile();
      setSuccessMessage('Profile name updated successfully.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    navigate('/login');
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2457F5]/15 bg-[#eef2ff] text-[#2457F5]">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#171923]">Account Profile</h2>
            <p className="text-xs text-slate-500">
              Manage your display name and review your verified role details.
            </p>
          </div>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {successMessage ? (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        ) : null}

        <form onSubmit={(event) => void handleSaveName(event)} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="account-full-name" className="block text-xs font-medium text-slate-700">
                Full name
              </label>
              <input
                id="account-full-name"
                type="text"
                minLength={2}
                maxLength={120}
                required
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                disabled={saving}
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#171923] focus:border-[#2457F5] focus:outline-none focus:ring-2 focus:ring-[#2457F5]/20"
              />
            </div>

            <div>
              <label htmlFor="account-email" className="block text-xs font-medium text-slate-700">
                Email address
              </label>
              <input
                id="account-email"
                type="email"
                value={user?.email ?? ''}
                disabled
                className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-[#F5F7FC] px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>
          </div>

          <div className="grid gap-4 rounded-xl border border-slate-200/80 bg-[#F5F7FC] p-4 text-xs sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Assigned Role
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 font-semibold text-[#171923] capitalize">
                <ShieldCheck className="h-3.5 w-3.5 text-[#2457F5]" />
                {profile?.role ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Member Since
              </p>
              <p className="mt-1 font-medium text-slate-700">
                {profile?.created_at
                  ? new Date(profile.created_at).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Account ID
              </p>
              <p className="mt-1 truncate font-mono text-[11px] text-slate-600">
                {user?.id ?? '—'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleSignOut()}
              className="border-rose-200 text-rose-700 hover:border-rose-300 hover:bg-rose-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>

            <Button type="submit" disabled={saving} size="md">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}

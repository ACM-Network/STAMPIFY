import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, UserPlus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, buttonClasses } from '../../components/ui/Button';
import { getDashboardPathForRole, useAuth } from '../../contexts/AuthContext';
import { AuthLayout } from '../../layouts/AuthLayout';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validatePassword(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

/**
 * Supabase Auth registration page.
 * All newly registered users receive role = 'customer' via the database trigger.
 */
export function RegisterPage() {
  const navigate = useNavigate();
  const { signUp, isConfigured, configError } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setErrorMessage('Full name must be between 2 and 120 characters.');
      return;
    }

    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      setErrorMessage(passwordError);
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUp({
        fullName: trimmedName,
        email: trimmedEmail,
        password,
      });

      if (result.error) {
        setErrorMessage(result.error);
        return;
      }

      if (result.requiresEmailConfirmation) {
        setConfirmationEmail(trimmedEmail);
        return;
      }

      if (result.profile) {
        navigate(getDashboardPathForRole(result.profile.role), { replace: true });
      } else {
        navigate('/customer', { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  }

  const displayedError =
    errorMessage ??
    (!isConfigured
      ? configError ?? 'Supabase credentials are not configured in .env.local.'
      : null);

  if (confirmationEmail) {
    return (
      <AuthLayout
        title="Verify your email"
        subtitle="Your STAMPIFY account has been created."
        footer={
          <span>
            Already confirmed?{' '}
            <Link to="/login" className="font-semibold text-emerald-700 hover:text-emerald-800">
              Sign in
            </Link>
          </span>
        }
      >
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold">Confirmation link sent</p>
              <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                We sent a verification link to <span className="font-semibold">{confirmationEmail}</span>.
                Confirm your email address, then sign in to access your dashboard.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <Link to="/login" className={buttonClasses('primary', 'lg', 'w-full')}>
            Continue to sign in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your STAMPIFY account"
      subtitle="Register to collect digital stamps and track rewards across participating shops."
      footer={
        <span>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-emerald-700 hover:text-emerald-800">
            Sign in
          </Link>
        </span>
      }
    >
      <div
        role="note"
        className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-xs leading-relaxed text-emerald-900"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <span>
          New registrations start as <strong>Customer</strong> accounts. Merchant and admin
          privileges are assigned separately through server-side verification.
        </span>
      </div>

      {displayedError ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs leading-relaxed text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{displayedError}</span>
        </div>
      ) : null}

      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="register-name" className="block text-xs font-medium text-slate-700">
            Full name
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Alex Rivera"
            disabled={submitting || !isConfigured}
            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-400"
          />
        </div>

        <div>
          <label htmlFor="register-email" className="block text-xs font-medium text-slate-700">
            Email address
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            disabled={submitting || !isConfigured}
            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-400"
          />
        </div>

        <div>
          <label htmlFor="register-password" className="block text-xs font-medium text-slate-700">
            Password
          </label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimum 8 characters (letters & numbers)"
            disabled={submitting || !isConfigured}
            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-400"
          />
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="block text-xs font-medium text-slate-700"
          >
            Confirm password
          </label>
          <input
            id="register-confirm-password"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Re-enter your password"
            disabled={submitting || !isConfigured}
            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-400"
          />
        </div>

        <Button
          type="submit"
          disabled={submitting || !isConfigured}
          className="w-full"
          size="lg"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4" />
              Create account
            </>
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}

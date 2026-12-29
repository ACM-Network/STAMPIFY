import { useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, LogIn } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { getDashboardPathForRole, useAuth } from '../../contexts/AuthContext';
import { AuthLayout } from '../../layouts/AuthLayout';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function resolvePostLoginTarget(from: unknown, rolePath: string): string {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//')) {
    return rolePath;
  }
  if (
    from === rolePath ||
    from.startsWith(`${rolePath}/`) ||
    from.startsWith(`${rolePath}?`) ||
    from.startsWith(`${rolePath}#`)
  ) {
    return from;
  }
  return rolePath;
}

/**
 * Supabase Auth login page redirecting authenticated users by verified database role.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, isConfigured, configError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signIn(trimmedEmail, password);
      if (result.error) {
        setErrorMessage(result.error);
        return;
      }

      if (result.profile) {
        const rolePath = getDashboardPathForRole(result.profile.role);
        const target = resolvePostLoginTarget(
          (location.state as { from?: unknown } | null)?.from,
          rolePath,
        );
        navigate(target, { replace: true });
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

  return (
    <AuthLayout
      title="Sign in to STAMPIFY"
      subtitle="Access your customer loyalty wallet, merchant terminal, or admin console."
      footer={
        <span>
          New to STAMPIFY?{' '}
          <Link to="/register" className="font-semibold text-[#2457F5] hover:text-[#1b44d1]">
            Create an account
          </Link>
        </span>
      }
    >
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
          <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            disabled={submitting || !isConfigured}
            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#171923] placeholder:text-slate-400 focus:border-[#2457F5] focus:outline-none focus:ring-2 focus:ring-[#2457F5]/20 disabled:bg-slate-50 disabled:text-slate-400"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            disabled={submitting || !isConfigured}
            className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#171923] placeholder:text-slate-400 focus:border-[#2457F5] focus:outline-none focus:ring-2 focus:ring-[#2457F5]/20 disabled:bg-slate-50 disabled:text-slate-400"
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
              Signing in...
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" />
              Sign in
            </>
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}

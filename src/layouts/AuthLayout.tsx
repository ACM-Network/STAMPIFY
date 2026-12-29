import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/ui/BrandLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Centered SaaS authentication layout for Login and Register routes.
 */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F5F7FC] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <BrandLogo to="/" />
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#171923]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Home
        </Link>
      </div>

      <main className="mx-auto my-8 w-full max-w-md">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <h1 className="text-xl font-bold tracking-tight text-[#171923] sm:text-2xl">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          </div>
          {children}
        </div>
        {footer ? <div className="mt-5 text-center text-sm text-slate-500">{footer}</div> : null}
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-slate-400">
        STAMPIFY — Digital Loyalty, Simplified.
      </footer>
    </div>
  );
}

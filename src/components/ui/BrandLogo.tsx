import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  showTagline?: boolean;
  size?: 'sm' | 'md';
}

/**
 * STAMPIFY geometric stamp-grid emblem and wordmark.
 */
export function BrandLogo({ to = '/', showTagline = false, size = 'md' }: BrandLogoProps) {
  const iconBoxClass = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-xl';
  const titleClass = size === 'sm' ? 'text-base' : 'text-lg';

  const content = (
    <span className="inline-flex items-center gap-2.5 group">
      <span
        className={`${iconBoxClass} flex items-center justify-center bg-emerald-600 shadow-xs ring-1 ring-emerald-700/20 transition-transform duration-200 group-hover:scale-[1.03]`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.75" fill="#FFFFFF" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.75" fill="#A7F3D0" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.75" fill="#A7F3D0" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.75" fill="#FFFFFF" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`${titleClass} font-bold tracking-tight text-slate-900`}>STAMPIFY</span>
        {showTagline ? (
          <span className="mt-0.5 text-[11px] font-medium text-slate-500">
            Digital Loyalty, Simplified.
          </span>
        ) : null}
      </span>
    </span>
  );

  if (!to) {
    return content;
  }

  return (
    <Link
      to={to}
      className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/40 rounded-lg"
    >
      {content}
    </Link>
  );
}

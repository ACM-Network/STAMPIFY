import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'light' | 'dark';
}

/**
 * STAMPIFY typography wordmark paired with a minimal geometric stamp emblem.
 */
export function BrandLogo({
  to = '/',
  showTagline = false,
  size = 'md',
  tone = 'light',
}: BrandLogoProps) {
  const iconBoxClass =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : size === 'lg'
        ? 'h-10 w-10 rounded-xl'
        : 'h-9 w-9 rounded-xl';

  const titleClass =
    size === 'sm'
      ? 'text-[15px]'
      : size === 'lg'
        ? 'text-xl'
        : 'text-[17px]';

  const wordColor = tone === 'dark' ? 'text-white' : 'text-[#171923]';
  const taglineColor = tone === 'dark' ? 'text-slate-400' : 'text-slate-500';

  const content = (
    <span className="group inline-flex items-center gap-2.5">
      <span
        className={`${iconBoxClass} flex shrink-0 items-center justify-center bg-[#2457F5] shadow-xs ring-1 ring-[#1b44d1]/30 transition-transform duration-200 group-hover:scale-[1.03]`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <rect x="4.5" y="4.5" width="6" height="6" rx="1.6" fill="#FFFFFF" />
          <rect x="13.5" y="4.5" width="6" height="6" rx="1.6" fill="#FFFFFF" fillOpacity="0.38" />
          <rect x="4.5" y="13.5" width="6" height="6" rx="1.6" fill="#FFFFFF" fillOpacity="0.38" />
          <circle cx="16.5" cy="16.5" r="3" fill="#FF713D" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`${titleClass} inline-flex items-baseline font-extrabold tracking-[-0.03em] ${wordColor}`}
        >
          <span>STAMPIFY</span>
          <span
            className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-[#FF713D]"
            aria-hidden="true"
          />
        </span>
        {showTagline ? (
          <span className={`mt-1 text-[11px] font-medium tracking-tight ${taglineColor}`}>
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
      className="inline-flex items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2457F5]/40"
    >
      {content}
    </Link>
  );
}

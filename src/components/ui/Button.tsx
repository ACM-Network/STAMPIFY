import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'accent';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#2457F5] text-white shadow-xs hover:bg-[#1b44d1] active:bg-[#1638b0] border border-[#2457F5] disabled:bg-[#2457F5]/50 disabled:border-[#2457F5]/50',
  secondary:
    'bg-[#eef2ff] text-[#1b44d1] border border-[#2457F5]/20 hover:bg-[#e0e7ff] disabled:opacity-60',
  accent:
    'bg-[#FF713D] text-white shadow-xs hover:bg-[#e85d2a] border border-[#FF713D] disabled:opacity-60',
  outline:
    'bg-white text-[#171923] border border-slate-200 shadow-xs hover:bg-slate-50 hover:border-slate-300 disabled:opacity-60',
  ghost:
    'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-[#171923] disabled:opacity-50',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8.5 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
};

export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  extra = '',
) {
  return [
    'inline-flex items-center justify-center font-medium transition-colors duration-150',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2457F5]/35 focus-visible:ring-offset-1',
    'disabled:cursor-not-allowed whitespace-nowrap',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    extra,
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Reusable button primitive with consistent STAMPIFY SaaS styling.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} {...props}>
      {children}
    </button>
  );
}

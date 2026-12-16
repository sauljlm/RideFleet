import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from './cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
type Size = 'sm' | 'md';

const VARIANTS: Record<Variant, string> = {
  // Asfalto para actuar; el azul placa queda para selección y enlaces.
  primary: 'bg-asphalt text-white hover:bg-asphalt-raised shadow-token-sm',
  accent: 'bg-plate text-white hover:bg-plate-hover shadow-token-sm',
  secondary: 'border border-line bg-surface text-ink hover:border-line-strong hover:bg-surface-hover shadow-token-sm',
  ghost: 'text-ink-secondary hover:bg-surface-hover hover:text-ink',
  danger: 'border border-overdue/30 bg-surface text-overdue hover:bg-overdue-subtle',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 gap-1.5 px-3 text-[13px]',
  md: 'h-10 gap-2 px-4 text-sm',
};

const BASE =
  'inline-flex shrink-0 items-center justify-center rounded-token-md font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50';

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', className?: string) {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

type ButtonProps = ComponentProps<'button'> & { variant?: Variant; size?: Size; icon?: ReactNode };

export function Button({ variant = 'primary', size = 'md', icon, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size; icon?: ReactNode };

export function ButtonLink({ variant = 'primary', size = 'md', icon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

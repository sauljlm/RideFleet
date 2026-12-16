import { AlertCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from './cn';

/** Vacío como invitación a actuar, no como mensaje de ánimo. */
export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center rounded-token-lg border border-dashed border-line-strong bg-surface px-6 py-10 text-center', className)}>
      {icon && <div className="mb-3 text-ink-muted">{icon}</div>}
      <p className="font-medium text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-secondary">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-token-md border border-overdue/25 bg-overdue-subtle px-3 py-2 text-sm text-overdue">
      <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-token-md bg-line/70', className)} />;
}

/** Bloque de carga para tablas/listas, con texto para lectores de pantalla. */
export function LoadingRows({ rows = 3, label = 'Cargando…' }: { rows?: number; label?: string }) {
  return (
    <div className="space-y-2" role="status">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

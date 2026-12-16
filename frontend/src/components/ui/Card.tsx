import type { ReactNode } from 'react';
import { cn } from './cn';

/** Superficie blanca con borde suave. `padded=false` para tablas que llegan al borde. */
export function Card({ children, className, padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <div className={cn('rounded-token-lg border border-line bg-surface shadow-token-sm', padded && 'p-5', className)}>
      {children}
    </div>
  );
}

/**
 * Sección con título. El título dice QUÉ se ve y la descripción, si hace
 * falta, el periodo o la regla ("atrasados y por vencer").
 */
export function Section({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('space-y-3', className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-ink">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-ink-muted">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** Par etiqueta/valor para fichas de detalle. */
export function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] font-medium uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd className="mt-1 text-sm text-ink break-words">{children}</dd>
    </div>
  );
}

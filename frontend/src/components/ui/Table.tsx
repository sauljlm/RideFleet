import type { ReactNode } from 'react';
import { cn } from './cn';

/*
 * Tabla de escritorio. En el celular las páginas muestran la misma
 * información como lista de tarjetas (ver `MobileList`): una tabla de 5
 * columnas cortada a la derecha escondía justo el estado y la deuda.
 */
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-token-lg border border-line bg-surface shadow-token-sm', className)}>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">{children}</table>
      </div>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b border-line bg-surface-sunken">
      <tr>{children}</tr>
    </thead>
  );
}

export function Th({ children, align = 'left', className }: { children?: ReactNode; align?: 'left' | 'right'; className?: string }) {
  return (
    <th
      scope="col"
      className={cn(
        'px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted whitespace-nowrap',
        align === 'right' ? 'text-right' : 'text-left',
        className,
      )}
    >
      {children}
    </th>
  );
}

export function TBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-line">{children}</tbody>;
}

export function Tr({ children, className }: { children: ReactNode; className?: string }) {
  return <tr className={cn('transition-colors hover:bg-surface-hover/60', className)}>{children}</tr>;
}

export function Td({ children, align = 'left', className }: { children?: ReactNode; align?: 'left' | 'right'; className?: string }) {
  return <td className={cn('px-4 py-3 align-middle text-ink', align === 'right' && 'text-right', className)}>{children}</td>;
}

/** Lista de tarjetas para el celular: una tarjeta por fila. */
export function MobileList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn('space-y-2.5', className)}>{children}</ul>;
}

export function MobileItem({ children, className }: { children: ReactNode; className?: string }) {
  return <li className={cn('rounded-token-lg border border-line bg-surface p-4 shadow-token-sm', className)}>{children}</li>;
}

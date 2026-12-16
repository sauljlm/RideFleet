import { AlertTriangle, CheckCircle2, CircleDashed, Clock, MinusCircle, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from './cn';

export type Tone = 'paid' | 'partial' | 'overdue' | 'pending' | 'neutral' | 'service';

const TONES: Record<Tone, { cls: string; icon: ReactNode }> = {
  paid: { cls: 'bg-paid-subtle text-paid', icon: <CheckCircle2 aria-hidden className="h-3.5 w-3.5" /> },
  partial: { cls: 'bg-partial-subtle text-partial', icon: <CircleDashed aria-hidden className="h-3.5 w-3.5" /> },
  overdue: { cls: 'bg-overdue-subtle text-overdue', icon: <AlertTriangle aria-hidden className="h-3.5 w-3.5" /> },
  pending: { cls: 'bg-pending-subtle text-pending', icon: <Clock aria-hidden className="h-3.5 w-3.5" /> },
  neutral: { cls: 'bg-neutral-subtle text-ink-secondary', icon: <MinusCircle aria-hidden className="h-3.5 w-3.5" /> },
  service: { cls: 'bg-partial-subtle text-partial', icon: <Wrench aria-hidden className="h-3.5 w-3.5" /> },
};

/** Estado con ícono + color + texto: nunca solo color. */
export function Badge({ tone, children, icon = true, className }: { tone: Tone; children: ReactNode; icon?: boolean; className?: string }) {
  const t = TONES[tone];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', t.cls, className)}>
      {icon && t.icon}
      {children}
    </span>
  );
}

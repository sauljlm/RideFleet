import type { DriverStatusLabel } from '@/types/payment';
import { Badge, type Tone } from './ui/Badge';

const LABELS: Record<DriverStatusLabel, string> = { 'al-dia': 'Al día', pendiente: 'Pendiente', atraso: 'Atraso' };
const TONES: Record<DriverStatusLabel, Tone> = { 'al-dia': 'paid', pendiente: 'pending', atraso: 'overdue' };

/** Estado de cobro del conductor, calculado por el backend a partir de su calendario de semanas. */
export function DriverStatusBadge({ status }: { status: DriverStatusLabel }) {
  return <Badge tone={TONES[status]}>{LABELS[status]}</Badge>;
}

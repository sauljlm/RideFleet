import type { Driver } from '@/types/driver';

/**
 * Cambio de día de pago que todavía no rige.
 *
 * Al cambiar el día, el backend lo programa desde la semana siguiente a la
 * semana en curso o a la última pagada (ver `planPaymentDayChange` en
 * backend/src/payments/ledger.util.ts): hasta esa fecha se sigue cobrando en
 * el día anterior. Sin decirlo en pantalla, ver el día viejo en cobros
 * pendientes parecía que el cambio no se había guardado.
 */
export interface UpcomingPaymentDay {
  /** Día nuevo (0 = domingo). */
  weekStartDay: number;
  /** Día que se sigue cobrando hasta `effectiveFrom`. */
  previousWeekStartDay: number;
  /** Primer día de cobro con el día nuevo (fecha UTC a medianoche). */
  effectiveFrom: string;
}

/** Hoy en Costa Rica como YYYY-MM-DD (las fechas de cobro son date-only). */
function todayCR(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Costa_Rica',
  }).format(new Date());
}

export function upcomingPaymentDay(
  driver: Pick<Driver, 'weekStartDay' | 'paymentDayChanges'>,
): UpcomingPaymentDay | null {
  const changes = driver.paymentDayChanges ?? [];
  if (changes.length === 0) return null;
  const last = [...changes].sort((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom),
  )[changes.length - 1];
  if (last.effectiveFrom.slice(0, 10) <= todayCR()) return null;
  return {
    weekStartDay: driver.weekStartDay,
    previousWeekStartDay: last.previousWeekStartDay,
    effectiveFrom: last.effectiveFrom,
  };
}

/** '22 dic.' */
export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

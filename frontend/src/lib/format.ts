/** Colones con signo menos tipográfico delante: "−₡465 000", no "₡-465 000". */
export function formatCRC(value: number): string {
  return `${value < 0 ? '−' : ''}₡${Math.abs(value).toLocaleString('es-CR')}`;
}

/** Fecha date-only de la API (medianoche UTC) sin desfase de zona horaria. */
export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('es-CR', { timeZone: 'UTC' });
}

export function formatKm(value: number): string {
  return `${value.toLocaleString('es-CR')} km`;
}

/** "los domingos", "los lunes", "los sábados"… a partir de la etiqueta del día. */
export function weekdayPlural(label: string): string {
  const lower = label.toLowerCase();
  return lower.endsWith('s') ? lower : `${lower}s`;
}

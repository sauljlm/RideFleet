/**
 * Paleta y utilidades compartidas por las gráficas.
 *
 * Los colores de serie son categóricos: identifican una magnitud (ingresos,
 * costos, ganancia), no su tamaño. El orden es fijo y cada concepto conserva
 * su color en todas las gráficas de la pantalla, así que un lector que
 * aprendió "ingresos es azul" no se pierde al cambiar de gráfica.
 *
 * Validada para daltonismo sobre fondo blanco (rediseño de dic. 2026,
 * simulación Machado 2009 de protanopía, deuteranopía y tritanopía): la
 * menor distancia entre dos colores es ΔE (CIE76) 19,5, sobre el mínimo
 * de 9. Contraste contra el blanco: ingresos 6,8:1, neto 5,4:1,
 * mantenimiento 3,2:1 y el cuarto categórico 2,2:1, así que ninguna gráfica
 * depende solo del color: todas llevan leyenda, etiquetas directas y una
 * vista de tabla.
 */
// Alineados con los tokens de globals.css (azul placa, pagado, atraso, neutros fríos).
export const SERIES = {
  revenue: '#1f4fd1',
  maintenance: '#eb6834',
  net: '#0f7a47',
} as const;

/** Orden fijo para desgloses categóricos (tipos de mantenimiento, métodos). */
export const CATEGORICAL = ['#1f4fd1', '#eb6834', '#0f7a47', '#eda100'];

/** Reservados para estado, nunca para identidad de una serie. */
export const STATUS = {
  good: '#0f7a47',
  critical: '#c22b2b',
} as const;

export const CHROME = {
  surface: '#ffffff',
  grid: '#dde1e6',
  axis: '#c7cdd4',
  muted: '#7b8591',
  secondary: '#4b5563',
  primary: '#111418',
} as const;

export interface ChartSeries {
  key: string;
  name: string;
  color: string;
}

export function formatCRC(value: number): string {
  // Signo menos tipográfico delante del símbolo: "−₡465 000".
  const rounded = Math.round(value);
  return `${rounded < 0 ? '−' : ''}₡${Math.abs(rounded).toLocaleString('es-CR')}`;
}

/** Para ejes y etiquetas dentro de las marcas, donde no cabe la cifra entera. */
export function formatCompactCRC(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : '';
  if (abs >= 1_000_000) {
    return `${sign}₡${(abs / 1_000_000).toLocaleString('es-CR', {
      maximumFractionDigits: 1,
    })} M`;
  }
  if (abs >= 1_000) {
    return `${sign}₡${(abs / 1_000).toLocaleString('es-CR', {
      maximumFractionDigits: abs >= 100_000 ? 0 : 1,
    })} k`;
  }
  return `${sign}₡${Math.round(abs)}`;
}

const MONTH_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/** '2026-03' → 'mar'. */
export function formatMonthShort(key: string): string {
  return MONTH_SHORT[Number(key.slice(5, 7)) - 1] ?? key;
}

/** '2026-03' → 'mar 2026'. */
export function formatMonthLong(key: string): string {
  return `${formatMonthShort(key)} ${key.slice(0, 4)}`;
}

/** '2026-03' → 'marzo de 2026', para textos corridos. */
export function formatMonthFull(key: string): string {
  const [year, month] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('es-CR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CR', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function niceStep(rough: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  const snapped = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return snapped * magnitude;
}

/**
 * Marcas de eje en números redondos que cubren [min, max]. Se prefieren
 * valores redondos a repartir el rango en partes iguales: el lector saca la
 * escala de la marca, y "₡250 k" se lee de un vistazo y "₡237.512" no.
 */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    return [0, Math.max(max, 1)];
  }
  const step = niceStep((max - min) / count);
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  // El acumulador se reconstruye desde `start` en cada vuelta en vez de
  // sumarse: sumar un paso fraccionario arrastra error de coma flotante y
  // produce marcas como 249.999,9999 en lugar de 250.000.
  for (let i = 0; start + i * step <= end + step * 1e-9; i += 1) {
    ticks.push(start + i * step);
  }
  return ticks;
}

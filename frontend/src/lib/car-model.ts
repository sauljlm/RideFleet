/**
 * Cómo se dibuja cada vehículo en 3D: qué carrocería genérica le toca según
 * su modelo y de qué color se pinta según el color registrado.
 *
 * Los modelos 3D son genéricos (Kenney Car Kit, CC0), no réplicas de cada
 * marca: sirven para reconocer de un vistazo el tipo y el color del carro.
 */

export type BodyType = 'sedan' | 'hatchback' | 'suv' | 'van' | 'pickup';

export const BODY_MODEL_URL: Record<BodyType, string> = {
  sedan: '/models/cars/sedan.glb',
  hatchback: '/models/cars/hatchback-sports.glb',
  suv: '/models/cars/suv.glb',
  van: '/models/cars/van.glb',
  pickup: '/models/cars/truck.glb',
};

export const BODY_TYPE_LABELS: Record<BodyType, string> = {
  sedan: 'Sedán',
  hatchback: 'Hatchback',
  suv: 'SUV',
  van: 'Microbús',
  pickup: 'Pickup',
};

// Modelos comunes en Costa Rica. Lo que no aparece se dibuja como sedán, que
// es lo más frecuente en flotas de plataformas.
const MODELS: Record<Exclude<BodyType, 'sedan'>, string[]> = {
  hatchback: [
    'swift', 'fit', 'jazz', 'i10', 'grand i10', 'i20', 'picanto', 'spark', 'march', 'celerio',
    'mirage', 'agya', 'wigo', 'alto', 'kwid', 'sandero', 'polo', 'gol', 'mazda 2', 'mazda2',
    'yaris hatchback', 'yaris hb', 'rio hatchback', 'rio hb', 'note', 'tiida', 'ignis', 'baleno', 'beat',
  ],
  suv: [
    'rav4', 'rav 4', 'cr-v', 'crv', 'hr-v', 'hrv', 'tucson', 'sportage', 'creta', 'kona', 'venue',
    'rush', 'fortuner', 'prado', 'land cruiser', 'raize', 'corolla cross', 'vitara', 'grand vitara',
    'jimny', 's-cross', 'duster', 'x-trail', 'xtrail', 'kicks', 'qashqai', 'juke', 'seltos', 'sonet',
    'sorento', 'santa fe', 'outlander', 'asx', 'montero', 'terios', 'bego', 'cx-3', 'cx-30', 'cx-5',
    'cx5', 'ecosport', 'escape', 'explorer', 'captur', 'koleos', 'tiggo', 'xpander', 'territory',
  ],
  van: [
    'hiace', 'h1', 'h-1', 'staria', 'urvan', 'nv350', 'avanza', 'ertiga', 'xl7', 'sienna', 'odyssey',
    'carnival', 'innova', 'serena', 'veloz', 'apv', 'starex',
  ],
  pickup: [
    'hilux', 'tacoma', 'navara', 'frontier', 'l200', 'ranger', 'd-max', 'dmax', 'bt-50', 'bt50',
    'amarok', 'colorado', 'tundra', 'np300',
  ],
};

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function includesWord(haystack: string, needle: string): boolean {
  // Palabra completa: "fit" no debe encajar en "profit", "rio" sí en "kia rio".
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`).test(haystack);
}

export function bodyTypeFor(brand: string, model: string): BodyType {
  const text = normalize(`${brand} ${model}`);
  // Las variantes más específicas primero: "yaris hatchback" antes que sedán,
  // "corolla cross" (SUV) antes que corolla.
  for (const type of ['hatchback', 'van', 'pickup', 'suv'] as const) {
    if (MODELS[type].some((name) => includesWord(text, name))) return type;
  }
  return 'sedan';
}

// Tonos de pintura automotriz, no colores puros de pantalla: un "rojo" de
// carro es más profundo que #ff0000 y un "blanco" no es blanco papel.
const PAINT: [string[], string][] = [
  [['blanco perla', 'perla'], '#f0efea'],
  [['blanco', 'white'], '#f1f2f4'],
  [['negro', 'black'], '#24272d'],
  [['gris oscuro', 'grafito', 'plomo', 'titanio'], '#6c737d'],
  [['plata', 'plateado', 'silver'], '#c3c8cf'],
  [['gris', 'gray', 'grey'], '#8c929b'],
  [['vino', 'guinda', 'burdeos', 'borgona'], '#7a2232'],
  [['rojo', 'red'], '#b8212b'],
  [['naranja', 'anaranjado', 'orange'], '#e0661f'],
  [['amarillo', 'yellow'], '#ecbd2c'],
  [['dorado', 'oro', 'champagne', 'champan'], '#c7a75e'],
  [['beige', 'crema', 'arena'], '#d6c6a2'],
  [['cafe', 'marron', 'chocolate', 'bronce', 'brown'], '#7a5640'],
  [['verde', 'green'], '#2f7d52'],
  [['celeste', 'turquesa'], '#6fa9d6'],
  [['azul', 'blue'], '#2a4f9e'],
  [['morado', 'violeta', 'purpura', 'lila'], '#5a3d86'],
];

/** Gris neutro cuando el color no se reconoce. */
export const UNKNOWN_PAINT = '#9aa0a8';

export function paintFor(color: string): string {
  const text = normalize(color);
  if (!text) return UNKNOWN_PAINT;
  for (const [names, hex] of PAINT) {
    if (names.some((name) => text.includes(name))) return hex;
  }
  return UNKNOWN_PAINT;
}

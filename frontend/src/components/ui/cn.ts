/** Une clases condicionales. No resuelve conflictos de Tailwind: no pasar dos clases que se pisen. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

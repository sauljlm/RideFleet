import { CarFront } from 'lucide-react';
import type { ReactNode } from 'react';
import { Plate } from './ui/Plate';

/**
 * Pantallas sin sesión (ingresar, registrarse, recuperar contraseña).
 * Escritorio: panel de asfalto con la marca y unas placas como firma
 * visual, formulario a la derecha. Celular: franja de asfalto arriba.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-canvas lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative overflow-hidden bg-asphalt px-6 py-8 text-white lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-12">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-token-md bg-plate">
            <CarFront aria-hidden className="h-5 w-5" />
          </span>
          <span className="font-display text-2xl font-bold tracking-tight">RideFleet</span>
        </div>

        <div className="hidden lg:block">
          <p className="max-w-md font-display text-[3.25rem] font-bold leading-[0.95] tracking-tight">
            Cada carro, cada conductor, cada semana.
          </p>
          <p className="mt-5 max-w-sm text-asphalt-muted">
            Cobros semanales, mantenimientos y rentabilidad de su flota de alquiler, en un solo lugar.
          </p>
        </div>

        {/* Firma visual: placas de la flota, levemente giradas como en un llavero. */}
        <div aria-hidden className="pointer-events-none hidden gap-4 lg:flex">
          <Plate plate="BRT482" className="-rotate-6 scale-125" />
          <Plate plate="BKS219" className="translate-y-3 rotate-3 scale-125" />
          <Plate plate="BPM731" className="-rotate-2 scale-125" />
        </div>

        {/* Líneas de carril */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-[repeating-linear-gradient(90deg,var(--color-asphalt-line)_0_28px,transparent_28px_48px)] lg:hidden" />
      </aside>

      <div className="flex items-start justify-center px-4 py-10 lg:items-center lg:py-12">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </main>
  );
}

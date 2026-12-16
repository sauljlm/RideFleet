import { cn } from './cn';

/**
 * Placa costarricense: el elemento distintivo de RideFleet. El dueño
 * identifica cada carro por su placa, así que se muestra como la placa real
 * (fondo blanco, franja azul superior "COSTA RICA", letra de señalización)
 * en vez de un texto suelto entre paréntesis.
 */
export function Plate({ plate, size = 'md', className }: { plate: string; size?: 'sm' | 'md'; className?: string }) {
  const text = plate.toUpperCase().replace(/\s+/g, '');
  return (
    <span
      className={cn(
        'inline-flex flex-col overflow-hidden rounded-[5px] border border-ink/70 bg-white text-ink shadow-token-sm align-middle',
        size === 'sm' ? 'min-w-[64px]' : 'min-w-[78px]',
        className,
      )}
      aria-label={`Placa ${text}`}
      role="img"
    >
      <span
        aria-hidden
        className={cn(
          'bg-plate text-center font-display font-semibold uppercase leading-none tracking-[0.18em] text-white',
          size === 'sm' ? 'py-[1px] text-[6px]' : 'py-[2px] text-[7px]',
        )}
      >
        Costa Rica
      </span>
      <span
        aria-hidden
        className={cn(
          'px-1.5 text-center font-display font-bold uppercase leading-none tracking-[0.08em]',
          size === 'sm' ? 'py-[3px] text-[13px]' : 'py-1 text-[16px]',
        )}
      >
        {text}
      </span>
    </span>
  );
}

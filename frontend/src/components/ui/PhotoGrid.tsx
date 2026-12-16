'use client';

import { ImagePlus, Loader2, X } from 'lucide-react';
import Image from 'next/image';
import type { ChangeEvent } from 'react';
import { ErrorText } from './States';
import { cn } from './cn';

/**
 * Fotos de un registro con la casilla para agregar al final de la rejilla.
 * Sustituye al <input type="file"> suelto: el input real queda oculto
 * visualmente pero sigue siendo enfocable, y el foco se dibuja en la casilla.
 */
export function PhotoGrid({
  photos,
  alt,
  onAdd,
  onRemove,
  removing = null,
  uploading = false,
  error,
  multiple = true,
  addLabel,
  round = false,
}: {
  photos: string[];
  alt: string;
  onAdd: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemove?: (url: string) => void;
  /** URL que se está quitando (se atenúa y bloquea las demás acciones). */
  removing?: string | null;
  uploading?: boolean;
  error?: string | null;
  multiple?: boolean;
  addLabel?: string;
  round?: boolean;
}) {
  const busy = uploading || removing !== null;
  const shape = round ? 'rounded-full' : 'rounded-token-md';
  return (
    <div>
      <ul className="flex flex-wrap gap-3">
        {photos.map((url) => (
          <li key={url} className="relative">
            <a href={url} target="_blank" rel="noopener noreferrer" className={cn('block overflow-hidden border border-line', shape)}>
              <Image
                src={url}
                alt={alt}
                width={112}
                height={112}
                className={cn('h-28 w-28 object-cover transition-opacity hover:opacity-90', removing === url && 'opacity-40')}
              />
            </a>
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(url)}
                disabled={busy}
                className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-surface bg-asphalt text-white shadow-token-sm hover:bg-overdue disabled:opacity-50"
                aria-label="Eliminar foto"
                title="Eliminar foto"
              >
                <X aria-hidden className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
        <li>
          <label
            className={cn(
              'flex h-28 w-28 cursor-pointer flex-col items-center justify-center gap-1.5 border-2 border-dashed border-line-strong bg-surface-sunken px-2 text-center text-[12px] font-medium text-ink-secondary transition-colors hover:border-plate hover:text-plate focus-within:border-plate focus-within:text-plate focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-plate',
              shape,
              uploading && 'pointer-events-none opacity-70',
            )}
          >
            {uploading ? <Loader2 aria-hidden className="h-5 w-5 animate-spin" /> : <ImagePlus aria-hidden className="h-5 w-5" />}
            {uploading ? 'Subiendo…' : (addLabel ?? (multiple ? 'Agregar fotos' : 'Subir foto'))}
            <input type="file" accept="image/*" multiple={multiple} onChange={onAdd} disabled={uploading} className="sr-only" />
          </label>
        </li>
      </ul>
      {error && <div className="mt-2"><ErrorText>{error}</ErrorText></div>}
    </div>
  );
}

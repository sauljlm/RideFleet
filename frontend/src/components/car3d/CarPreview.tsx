'use client';

import { CarFront, Rotate3d, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { bodyTypeFor, paintFor } from '@/lib/car-model';
import { cn } from '@/components/ui/cn';

type Renderer = typeof import('./car-renderer');

// El motor 3D (three.js) se descarga solo cuando hay una vista previa en
// pantalla y una sola vez para toda la página.
let rendererModule: Promise<Renderer> | null = null;
function loadRenderer(): Promise<Renderer> {
  rendererModule ??= import('./car-renderer');
  return rendererModule;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// `fit` < 1 acerca la cámara: en la miniatura el carro llena el recuadro.
const SIZES = {
  card: { width: 960, height: 540, fit: 0.8 },
  thumb: { width: 288, height: 184, fit: 0.72 },
  // Casi cuadrada: portada lateral de las tarjetas del celular.
  tile: { width: 300, height: 280, fit: 0.66 },
} as const;

/**
 * Ilustración 3D del vehículo: carrocería según el modelo y pintura según el
 * color registrado. En `card` se puede girar: al pasar el mouse da vueltas
 * solo, y con el botón 3D (táctil o teclado) se arrastra para verlo desde
 * cualquier ángulo.
 */
export function CarPreview({
  brand,
  model,
  color,
  variant = 'card',
  className,
}: {
  brand: string;
  model: string;
  color: string;
  variant?: keyof typeof SIZES;
  className?: string;
}) {
  const type = bodyTypeFor(brand, model);
  const paint = paintFor(color);
  const { width, height, fit } = SIZES[variant];
  const interactive = variant === 'card';

  const [image, setImage] = useState<{ key: string; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<'off' | 'hover' | 'pinned'>('off');
  const [liveReady, setLiveReady] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const key = `${type}|${paint}|${variant}`;

  useEffect(() => {
    let ignore = false;
    loadRenderer()
      .then((r) => r.snapshot(type, paint, width, height, fit))
      .then((url) => {
        if (!ignore) setImage({ key, url });
      })
      .catch(() => {
        // Sin WebGL (o con el modelo sin cargar) queda el ícono de siempre.
        if (!ignore) setFailed(true);
      });
    return () => {
      ignore = true;
    };
  }, [type, paint, width, height, fit, key]);

  useEffect(() => {
    const container = stageRef.current;
    if (mode === 'off' || !container) return;
    let detach: (() => void) | null = null;
    let cancelled = false;
    loadRenderer().then((r) => {
      if (cancelled) return;
      detach = r.attach(container, type, paint, {
        autoRotate: !prefersReducedMotion(),
        onReady: () => {
          if (!cancelled) setLiveReady(true);
        },
      });
    });
    return () => {
      cancelled = true;
      detach?.();
      setLiveReady(false);
    };
  }, [mode, type, paint]);

  const shown = image?.key === key ? image.url : null;
  const live = mode !== 'off' && liveReady;

  return (
    <div
      className={cn('relative overflow-hidden', className)}
      onPointerEnter={(e) => {
        if (interactive && e.pointerType === 'mouse' && mode === 'off') setMode('hover');
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse' && mode === 'hover') setMode('off');
      }}
    >
      {/* Escenario: un piso con degradado, como un estudio fotográfico. */}
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_100%,#ffffff_0%,var(--color-surface-sunken)_60%,#e4e8ec_100%)]" />

      {!shown && (
        <span aria-hidden className={cn('absolute inset-0 flex items-center justify-center text-line-strong', !failed && 'animate-pulse')}>
          <CarFront className={variant === 'card' ? 'h-14 w-14' : 'h-7 w-7'} strokeWidth={1.25} />
        </span>
      )}
      {shown && (
        // Imagen generada en el navegador (blob:), next/image no aplica.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={shown}
          alt=""
          draggable={false}
          className={cn('absolute inset-0 h-full w-full object-contain transition-opacity duration-300', live && 'opacity-0')}
        />
      )}

      {interactive && <div ref={stageRef} className="absolute inset-0" />}

      {interactive && shown && (
        <button
          type="button"
          onClick={() => setMode((m) => (m === 'pinned' ? 'off' : 'pinned'))}
          aria-pressed={mode === 'pinned'}
          className="absolute bottom-2.5 right-2.5 z-10 inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface/90 px-3 text-[12px] font-medium text-ink-secondary shadow-token-sm backdrop-blur transition-colors hover:text-ink"
        >
          {mode === 'pinned' ? <X aria-hidden className="h-3.5 w-3.5" /> : <Rotate3d aria-hidden className="h-3.5 w-3.5" />}
          {mode === 'pinned' ? 'Cerrar 3D' : '3D'}
          <span className="sr-only">{mode === 'pinned' ? '' : `: girar el ${brand} ${model}`}</span>
        </button>
      )}
    </div>
  );
}

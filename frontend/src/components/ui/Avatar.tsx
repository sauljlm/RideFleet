import { PhotoThumbnail } from '@/components/PhotoThumbnail';
import { cn } from './cn';

/** Foto del conductor o sus iniciales sobre asfalto claro. */
export function Avatar({ name, photo, size = 36, className }: { name: string; photo?: string | null; size?: number; className?: string }) {
  if (photo) return <PhotoThumbnail src={photo} alt={name} size={size} rounded="full" />;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  return (
    <span
      aria-hidden
      // Las iniciales crecen con el círculo: 13 px en 36 px, ~29 px en 80 px.
      style={{ width: size, height: size, fontSize: Math.max(13, Math.round(size * 0.36)) }}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-asphalt font-display font-semibold tracking-wide text-asphalt-ink', className)}
    >
      {initials}
    </span>
  );
}

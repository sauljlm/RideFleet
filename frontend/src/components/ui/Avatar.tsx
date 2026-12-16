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
      style={{ width: size, height: size }}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-asphalt font-display text-[13px] font-semibold tracking-wide text-asphalt-ink', className)}
    >
      {initials}
    </span>
  );
}

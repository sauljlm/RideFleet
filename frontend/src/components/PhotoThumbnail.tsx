import Image from 'next/image';

interface PhotoThumbnailProps {
  src: string | null;
  alt: string;
  size?: number;
  rounded?: 'full' | 'md';
}

export function PhotoThumbnail({
  src,
  alt,
  size = 56,
  rounded = 'md',
}: PhotoThumbnailProps) {
  const roundedClass = rounded === 'full' ? 'rounded-full' : 'rounded-token-md';

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex shrink-0 items-center justify-center bg-line text-xs font-medium text-ink-muted ${roundedClass}`}
      >
        {alt.charAt(0).toUpperCase()}
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={`shrink-0 object-cover ${roundedClass}`}
      style={{ width: size, height: size }}
    />
  );
}

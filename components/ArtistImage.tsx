'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';

export const DEFAULT_ARTIST_LOGO = '/brand/guta-musica-logo.png';
export const DEFAULT_ARTIST_AVATAR = '/brand/guta-musica-favicon-512.png';

export function isInvalidArtistImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return true;
  const trimmed = url.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return true;
  // PocketBase file URL without filename (e.g. .../api/files/<collection>/<id>/)
  if (/\/api\/files\/[^/]+\/[^/]+\/?$/i.test(trimmed)) return true;
  return false;
}

export function isDefaultBrandAsset(url?: string | null): boolean {
  if (!url) return true;
  return (
    url === DEFAULT_ARTIST_LOGO ||
    url === DEFAULT_ARTIST_AVATAR ||
    url.startsWith('/brand/guta-musica-')
  );
}

interface ArtistImageProps {
  src?: string | null;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  fallbackClassName?: string;
  variant?: 'card' | 'banner' | 'avatar';
}

export const ArtistImage: React.FC<ArtistImageProps> = ({
  src,
  alt,
  sizes = '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw',
  priority = false,
  className = 'object-cover object-center',
  fallbackClassName,
  variant = 'card',
}) => {
  const defaultFallback = variant === 'avatar' ? DEFAULT_ARTIST_AVATAR : DEFAULT_ARTIST_LOGO;
  const initialSrc = isInvalidArtistImageUrl(src) ? defaultFallback : (src as string).trim();

  const [currentSrc, setCurrentSrc] = useState<string>(initialSrc);
  const [failed, setFailed] = useState<boolean>(isInvalidArtistImageUrl(src));

  useEffect(() => {
    const next = isInvalidArtistImageUrl(src) ? defaultFallback : (src as string).trim();
    setCurrentSrc(next);
    setFailed(isInvalidArtistImageUrl(src));
  }, [src, defaultFallback]);

  const showingFallback = failed || isDefaultBrandAsset(currentSrc);

  const computedFallbackClass =
    fallbackClassName ||
    (variant === 'avatar'
      ? 'object-contain p-3 bg-[#0c0d10]'
      : variant === 'banner'
        ? 'object-contain p-8 bg-[#0c0d10] opacity-25'
        : 'object-contain p-6 bg-[#0c0d10]');

  return (
    <Image
      src={currentSrc}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      onError={() => {
        if (currentSrc !== defaultFallback) {
          setCurrentSrc(defaultFallback);
          setFailed(true);
        }
      }}
      className={showingFallback ? computedFallbackClass : className}
    />
  );
};

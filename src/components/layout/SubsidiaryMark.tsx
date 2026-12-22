import { useState } from 'react';
import type { BrandAssetConfig } from '../../data/brandConfig';

interface SubsidiaryMarkProps {
  brand: BrandAssetConfig;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-7 min-w-[58px] px-2 text-[10px]',
  md: 'h-8 min-w-[68px] px-2.5 text-[11px]',
  lg: 'h-10 min-w-[84px] px-3 text-xs',
};

const IMG_SIZE_CLASSES = {
  sm: 'h-4 max-w-[78px]',
  md: 'h-5 max-w-[96px]',
  lg: 'h-6 max-w-[116px]',
};

/**
 * Renders the subsidiary/group logo from `src/data/brandConfig.ts`.
 * Shows the corporate monogram immediately underneath while loading so no empty white box flashes,
 * and falls back gracefully if `logoPath` is null or fails to load.
 */
export function SubsidiaryMark({ brand, size = 'md', className = '' }: SubsidiaryMarkProps) {
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  if (brand.logoPath && !imgError) {
    return (
      <div
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/90 bg-white/95 shadow-xs ${SIZE_CLASSES[size]} ${className}`}
      >
        {!imgLoaded && (
          <span
            className="text-[10px] font-bold tracking-wider"
            style={{ color: brand.primaryColor }}
            aria-hidden="true"
          >
            {brand.monogram}
          </span>
        )}
        <img
          src={brand.logoPath}
          alt={brand.logoAlt}
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgError(true)}
          className={`w-auto object-contain transition-opacity duration-200 ${IMG_SIZE_CLASSES[size]} ${
            imgLoaded ? 'opacity-100' : 'absolute opacity-0'
          }`}
          loading="eager"
          decoding="async"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={brand.logoAlt}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-white/20 font-bold tracking-wider text-white shadow-xs select-none ${SIZE_CLASSES[size]} ${className}`}
      style={{
        background: `linear-gradient(135deg, ${brand.primaryColor} 0%, ${brand.accentColor} 100%)`,
      }}
    >
      <svg viewBox="0 0 18 18" fill="none" className="ml-1 h-3 w-3 opacity-90" aria-hidden="true">
        <path
          d="M9 1.5L15.5 5.25V12.75L9 16.5L2.5 12.75V5.25L9 1.5Z"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle cx="9" cy="9" r="2.1" fill="currentColor" />
      </svg>
      <span>{brand.monogram}</span>
    </div>
  );
}

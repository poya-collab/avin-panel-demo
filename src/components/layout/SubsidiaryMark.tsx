import { useState } from 'react';
import type { BrandAssetConfig } from '../../data/brandConfig';

interface SubsidiaryMarkProps {
  brand: BrandAssetConfig;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-7 px-1.5 min-w-[34px] text-[10px]',
  md: 'h-9 px-2 min-w-[44px] text-[11px]',
  lg: 'h-12 px-2.5 min-w-[58px] text-xs',
};

/**
 * Renders the subsidiary/group logo from `src/data/brandConfig.ts`.
 * Automatically falls back to a crisp corporate SVG monogram if `logoPath` is null or fails to load.
 */
export function SubsidiaryMark({ brand, size = 'md', className = '' }: SubsidiaryMarkProps) {
  const [imgError, setImgError] = useState(false);

  if (brand.logoPath && !imgError) {
    return (
      <div
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs ${SIZE_CLASSES[size]} ${className}`}
      >
        <img
          src={brand.logoPath}
          alt={brand.logoAlt}
          onError={() => setImgError(true)}
          className="h-full w-auto max-w-[110px] object-contain"
          loading="eager"
          decoding="async"
        />
      </div>
    );
  }

  // Minimalist corporate monogram fallback matching brand palette
  return (
    <div
      aria-label={brand.logoAlt}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-white/20 font-extrabold tracking-wider text-white shadow-xs select-none ${SIZE_CLASSES[size]} ${className}`}
      style={{
        background: `linear-gradient(135deg, ${brand.primaryColor} 0%, ${brand.accentColor} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 18 18"
        fill="none"
        className="ml-1 h-3.5 w-3.5 opacity-90"
        aria-hidden="true"
      >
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

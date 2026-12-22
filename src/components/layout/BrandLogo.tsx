import { useState } from 'react';
import { GROUP_BRAND } from '../../data/brandConfig';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
}

export function BrandLogo({ variant = 'dark', compact = false }: BrandLogoProps) {
  const isLight = variant === 'light';
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  return (
    <div className="flex items-center gap-2.5 select-none">
      {GROUP_BRAND.logoPath && !imgError ? (
        <div
          className={`relative flex h-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/95 px-2 shadow-sm ${
            isLight ? 'ring-1 ring-white/25' : 'border border-slate-200'
          }`}
        >
          {!imgLoaded && (
            <span
              className="text-[11px] font-bold tracking-wider"
              style={{ color: GROUP_BRAND.primaryColor }}
              aria-hidden="true"
            >
              {GROUP_BRAND.monogram}
            </span>
          )}
          <img
            src={GROUP_BRAND.logoPath}
            alt={GROUP_BRAND.logoAlt}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            className={`h-5 w-auto max-w-[92px] object-contain transition-opacity duration-200 ${
              imgLoaded ? 'opacity-100' : 'absolute opacity-0'
            }`}
            loading="eager"
            decoding="async"
          />
        </div>
      ) : (
        <div
          className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm ${
            isLight
              ? 'bg-white/15 ring-1 ring-white/25'
              : 'bg-gradient-to-br from-slate-900 to-blue-900 text-white'
          }`}
        >
          <span className="text-xs font-bold tracking-wide text-white">{GROUP_BRAND.monogram}</span>
        </div>
      )}

      {!compact && (
        <div className="flex flex-col leading-tight">
          <span
            className={`text-sm font-bold tracking-tight ${
              isLight ? 'text-white' : 'text-slate-900'
            }`}
          >
            {GROUP_BRAND.nameFa}
          </span>
          <span
            className={`text-[10px] font-medium tracking-wide ${
              isLight ? 'text-sky-200/85' : 'text-slate-500'
            }`}
          >
            {GROUP_BRAND.nameEn}
          </span>
        </div>
      )}
    </div>
  );
}

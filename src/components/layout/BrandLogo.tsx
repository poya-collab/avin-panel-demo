import { useState } from 'react';
import { GROUP_BRAND } from '../../data/brandConfig';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
}

export function BrandLogo({ variant = 'dark', compact = false }: BrandLogoProps) {
  const isLight = variant === 'light';
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex items-center gap-3 select-none">
      {GROUP_BRAND.logoPath && !imgError ? (
        <div
          className={`flex h-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white px-2 shadow-sm ${
            isLight ? 'ring-1 ring-white/25' : 'border border-slate-200'
          }`}
        >
          <img
            src={GROUP_BRAND.logoPath}
            alt={GROUP_BRAND.logoAlt}
            onError={() => setImgError(true)}
            className="h-7 w-auto max-w-[110px] object-contain"
            loading="eager"
            decoding="async"
          />
        </div>
      ) : (
        <div
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
            isLight
              ? 'bg-white/15 ring-1 ring-white/25'
              : 'bg-gradient-to-br from-slate-900 to-blue-900 text-white'
          }`}
        >
          <span className="text-xs font-extrabold tracking-wide text-white">
            {GROUP_BRAND.monogram}
          </span>
        </div>
      )}

      {!compact && (
        <div className="flex flex-col leading-tight">
          <span
            className={`text-sm font-extrabold tracking-tight ${
              isLight ? 'text-white' : 'text-slate-900'
            }`}
          >
            {GROUP_BRAND.nameFa}
          </span>
          <span
            className={`text-[11px] font-medium tracking-wide ${
              isLight ? 'text-sky-200/90' : 'text-slate-500'
            }`}
          >
            {GROUP_BRAND.nameEn}
          </span>
        </div>
      )}
    </div>
  );
}

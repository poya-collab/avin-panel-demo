interface BrandLogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
}

export function BrandLogo({ variant = 'dark', compact = false }: BrandLogoProps) {
  const isLight = variant === 'light';

  return (
    <div className="flex items-center gap-3 select-none">
      {/* Geometric pharmaceutical emblem: capsule + molecular hexagon */}
      <div
        className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
          isLight
            ? 'bg-white/15 ring-1 ring-white/25'
            : 'bg-gradient-to-br from-slate-900 to-blue-900 text-white'
        }`}
      >
        <svg viewBox="0 0 32 32" fill="none" className="h-6 w-6" aria-hidden="true">
          <path
            d="M16 3L27 9.5V22.5L16 29L5 22.5V9.5L16 3Z"
            stroke="currentColor"
            strokeWidth="1.9"
            className="text-sky-200"
          />
          <path
            d="M16 9V23M9 16H23"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="text-white"
          />
          <circle cx="23" cy="9.5" r="2.2" className="fill-amber-400" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-tight">
          <span
            className={`text-sm font-extrabold tracking-tight ${
              isLight ? 'text-white' : 'text-slate-900'
            }`}
          >
            گروه دارویی اوین
          </span>
          <span
            className={`text-[11px] font-medium tracking-wide ${
              isLight ? 'text-sky-200/90' : 'text-slate-500'
            }`}
          >
            Avin Pharma Group
          </span>
        </div>
      )}
    </div>
  );
}

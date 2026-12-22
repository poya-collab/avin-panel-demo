interface AvatarProps {
  initials: string;
  colorClass?: string;
  styleIndex?: number;
  photoUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  title?: string;
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-7 w-7',
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-14 w-14',
  xl: 'h-20 w-20',
};

const AVATAR_PRESETS = [
  { bg: '#0F172A', accent: '#38BDF8', silhouette: '#E2E8F0', ring: '#1E3A8A' },
  { bg: '#065F46', accent: '#6EE7B7', silhouette: '#ECFDF5', ring: '#047857' },
  { bg: '#1E3A8A', accent: '#93C5FD', silhouette: '#EFF6FF', ring: '#1D4ED8' },
  { bg: '#0C4A6E', accent: '#5EEAD4', silhouette: '#F0F9FF', ring: '#0369A1' },
  { bg: '#7C2D12', accent: '#FCD34D', silhouette: '#FFFBEB', ring: '#B45309' },
  { bg: '#312E81', accent: '#C4B5FD', silhouette: '#EEF2FF', ring: '#4338CA' },
] as const;

export const AVATAR_STYLE_COUNT = AVATAR_PRESETS.length;

export function Avatar({
  initials,
  styleIndex = 0,
  photoUrl,
  size = 'md',
  title,
  className = '',
}: AvatarProps) {
  if (photoUrl) {
    return (
      <div
        title={title}
        aria-label={title}
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100 shadow-sm ring-1 ring-slate-200 ${SIZE_CLASSES[size]} ${className}`}
      >
        <img
          src={photoUrl}
          alt={title ?? initials}
          className="h-full w-full object-cover"
          loading="eager"
          decoding="async"
        />
      </div>
    );
  }

  const preset = AVATAR_PRESETS[Math.abs(styleIndex) % AVATAR_PRESETS.length];

  return (
    <div
      title={title}
      aria-label={title ?? initials}
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl shadow-sm select-none ${SIZE_CLASSES[size]} ${className}`}
      style={{ backgroundColor: preset.bg }}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        {/* Subtle corporate geometric glow */}
        <circle cx="52" cy="14" r="18" fill={preset.accent} opacity="0.22" />
        <circle cx="10" cy="56" r="16" fill={preset.ring} opacity="0.45" />
        {/* Gender-neutral minimal illustrated portrait silhouette */}
        <circle cx="32" cy="24" r="10.5" fill={preset.silhouette} opacity="0.95" />
        <path
          d="M14 57C14 44.85 22.06 37 32 37C41.94 37 50 44.85 50 57V64H14V57Z"
          fill={preset.silhouette}
          opacity="0.92"
        />
        {/* Crisp collar accent */}
        <path
          d="M26 39L32 46L38 39"
          fill="none"
          stroke={preset.accent}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
